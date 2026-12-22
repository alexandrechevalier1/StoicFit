import type { ExerciseLevel, PlanWeek, Prescription, SetLog } from '../../models';
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, type MuscleGroup } from '../muscleGroups';
import { computeMuscleVolume, daysBetween, type PreparedSets } from '../muscleVolume';
import type { TrainingObjective, VolumeTargets } from '../volumeTargets';
import { BODY_AREA_LABELS } from './constraints';
import { suggestLoad, type MaxLoads } from './loads';
import {
  estimateMinutes,
  isAllowed,
  isShortSession,
  shortenSession,
  type PlanConstraints,
  type PlannedExercise,
  type SessionPlan,
} from './plan';
import { COACH_POOL, getPoolExercise, SLOT_IDS, SLOTS, type PoolExercise } from './pool';
import { buildWeeks } from './progression';

export const FOCUS_LABELS = {
  auto: 'Automatique',
  full: 'Corps entier',
  upper: 'Haut du corps',
  lower: 'Bas du corps',
  push: 'Poussée',
  pull: 'Tirage',
} as const;

export type Focus = keyof typeof FOCUS_LABELS;

export interface CoachRequest extends PlanConstraints {
  level: ExerciseLevel;
  objective: TrainingObjective;
  targets: VolumeTargets;
  secondaryWeight: number;
  maxLoads: MaxLoads;
  minutes: number;
  daysPerWeek: number;
  priorityGroups: MuscleGroup[];
  favoriteIds: string[];
  /** Historique complet, et sa version préparée pour les calculs de volume. */
  setLogs: SetLog[];
  prepared: PreparedSets;
  todayKey: string;
  /** Change les choix entre deux générations ; mêmes données et même graine = même résultat. */
  seed: number;
}

export interface CoachProgram {
  sessions: SessionPlan[];
  weeks: PlanWeek[];
  notes: string[];
}

export interface CoachSession {
  session: SessionPlan;
  notes: string[];
}

const HALVES: Record<Focus, readonly string[]> = {
  auto: ['push', 'pull', 'lower', 'core'],
  full: ['push', 'pull', 'lower', 'core'],
  upper: ['push', 'pull'],
  lower: ['lower', 'core'],
  push: ['push'],
  pull: ['pull'],
};

const WEEK_SPLITS: Record<number, Focus[]> = {
  1: ['full'],
  2: ['full', 'full'],
  3: ['full', 'full', 'full'],
  4: ['upper', 'lower', 'upper', 'lower'],
  5: ['upper', 'lower', 'push', 'pull', 'lower'],
  6: ['push', 'pull', 'lower', 'push', 'pull', 'lower'],
};

const RECOVERY_DAYS = 2;
const RECOVERY_MIN_SETS = 3;
const MAX_SESSION_SETS_PER_GROUP = 8;
/** Une séance isolée ne rattrape pas toute la semaine d'un coup. */
const SINGLE_SESSION_SETS = 6;
const MIN_BENEFIT = 1;
const GAP_DAYS = 28;
const MIN_GAP_HISTORY_DAYS = 14;

type Needs = Record<MuscleGroup, number>;

const needsFrom = (getNeed: (group: MuscleGroup) => number) =>
  Object.fromEntries(MUSCLE_GROUP_IDS.map((group) => [group, getNeed(group)])) as Needs;

/** Petit générateur pseudo-aléatoire : la graine 0 ne perturbe pas les choix. */
function createRandom(seed: number) {
  let state = seed;
  return () => {
    if (seed === 0) return 0;
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

// --- Contexte tiré de l'historique ---

export interface TrainingContext {
  lastWeek: Needs;
  /** Muscles sous leur minimum sur 4 semaines, du plus en retard au moins en retard. */
  gaps: MuscleGroup[];
  /** Muscles déjà travaillés hier ou aujourd'hui. */
  recovering: Set<MuscleGroup>;
}

export function buildContext({ prepared, todayKey, secondaryWeight, targets }: CoachRequest): TrainingContext {
  const week = computeMuscleVolume(prepared, todayKey, 7, secondaryWeight);
  const month = computeMuscleVolume(prepared, todayKey, GAP_DAYS, secondaryWeight);
  const hasHistory =
    prepared.firstDateKey !== undefined && daysBetween(prepared.firstDateKey, todayKey) + 1 >= MIN_GAP_HISTORY_DAYS;
  const ratio = (group: MuscleGroup) => month.groups[group].weeklySets / targets[group].min;

  const recentSets = new Map<MuscleGroup, number>();
  prepared.counted.forEach(({ dateKey, groups }) => {
    if (daysBetween(dateKey, todayKey) >= RECOVERY_DAYS) return;
    groups.forEach((role, group) => {
      if (role === 'primary') recentSets.set(group, (recentSets.get(group) ?? 0) + 1);
    });
  });

  return {
    lastWeek: needsFrom((group) => week.groups[group].totalSets),
    gaps:
      hasHistory && month.countedSets > 0
        ? MUSCLE_GROUP_IDS.filter((group) => targets[group].min > 0 && ratio(group) < 1).sort((a, b) => ratio(a) - ratio(b))
        : [],
    recovering: new Set(MUSCLE_GROUP_IDS.filter((group) => (recentSets.get(group) ?? 0) >= RECOVERY_MIN_SETS)),
  };
}

/** Volume hebdomadaire visé : bas de la cible, plus haut pour les priorités et les lacunes. */
function weeklyGoal(request: CoachRequest, context: TrainingContext): Needs {
  return needsFrom((group) => {
    const { min, max } = request.targets[group];
    if (request.priorityGroups.includes(group)) return min > 0 ? min + 0.6 * (max - min) : 0.35 * max;
    if (min === 0) return 0;
    return min + (context.gaps.includes(group) ? 0.35 : 0.2) * (max - min);
  });
}

// --- Prescription ---

const isLoadable = (item: PoolExercise) => !['bodyweight', 'band', 'other', 'swissBall'].includes(item.exercise.equipment);

function prescribe(item: PoolExercise, sets: number, request: CoachRequest): Prescription {
  const { objective, level, minutes, setLogs, todayKey, maxLoads } = request;
  const isCompound = SLOTS[item.slot].kind === 'compound';
  // Des séries très lourdes sur une jambe, au poids du corps ou à l'élastique n'auraient pas de sens.
  const isHeavy = isCompound && !item.unilateral && ['barbell', 'dumbbell', 'machine', 'cable'].includes(item.exercise.equipment);
  const isHardBodyweight = item.hard && !isLoadable(item);
  const base = {
    muscle: isCompound ? { repMin: 6, repMax: 10, rir: 2, restSeconds: 120 } : { repMin: 10, repMax: 15, rir: 1, restSeconds: 75 },
    strength: isHeavy ? { repMin: 3, repMax: 6, rir: 2, restSeconds: 180 } : isCompound ? { repMin: 6, repMax: 10, rir: 2, restSeconds: 120 } : { repMin: 8, repMax: 12, rir: 2, restSeconds: 90 },
    maintenance: isCompound ? { repMin: 8, repMax: 12, rir: 3, restSeconds: 90 } : { repMin: 10, repMax: 15, rir: 3, restSeconds: 60 },
  }[objective];
  const beginnerMargin = level === 'beginner' ? 1 : 0;

  const prescription: Prescription = {
    sets,
    // Sans charge réglable, on compense par les reps ; un débutant apprend mieux avec des séries plus longues.
    // Exception : les mouvements exigeants au poids du corps, où 10 reps sont déjà beaucoup.
    repMin: isHardBodyweight ? 4 : Math.max(base.repMin, isLoadable(item) ? 0 : 8, level === 'beginner' ? 6 : 0),
    repMax: isHardBodyweight ? 10 : Math.max(base.repMax, isLoadable(item) ? 0 : 15, level === 'beginner' ? 10 : 0),
    rir: base.rir + beginnerMargin,
    restSeconds: isShortSession(minutes) ? Math.max(45, Math.round((base.restSeconds * 0.7) / 15) * 15) : base.restSeconds,
  };
  // Les reps sont adaptées dès maintenant (poids du corps, matériel trop léger) pour que la durée reste juste.
  const { repMin, repMax } = suggestLoad(setLogs, item.id, prescription, { todayKey, maxLoads });
  return { ...prescription, repMin, repMax };
}

// --- Choix des exercices ---

/** Exercices déjà pratiqués ces 3 derniers mois : on sait en estimer la charge. */
function listKnownIds({ prepared, todayKey }: CoachRequest) {
  return new Set(
    prepared.counted.filter(({ dateKey }) => daysBetween(dateKey, todayKey) <= 90).map(({ exercise }) => exercise.id)
  );
}

function createPicker(request: CoachRequest) {
  const random = createRandom(request.seed);
  const knownIds = listKnownIds(request);
  const jitter = new Map(COACH_POOL.map((item) => [item.id, random() * 3.5]));
  const canLoad = request.gear.some((gear) => !['bench', 'band', 'straps', 'pullupBar', 'swissBall'].includes(gear));
  const allowed = COACH_POOL.filter(
    (item) =>
      isAllowed(item, request) &&
      (knownIds.has(item.id) || !(request.level === 'beginner' && (item.hard || item.exercise.level === 'expert')))
  );

  const score = (item: PoolExercise, usedIds: ReadonlySet<string>) => {
    // La première ligne de chaque emplacement est la plus classique.
    const position = allowed.filter((other) => other.slot === item.slot).indexOf(item);
    return (
      (knownIds.has(item.id) ? 2.5 : 0) +
      (request.favoriteIds.includes(item.id) ? 1.5 : 0) +
      (canLoad && isLoadable(item) ? (request.objective === 'strength' ? 3 : 1.5) : 0) -
      (request.level === 'beginner' && item.exercise.level === 'intermediate' ? 1.5 : 0) -
      (item.hard && !knownIds.has(item.id) ? 1 : 0) -
      (usedIds.has(item.id) ? 3 : 0) -
      0.3 * position +
      (jitter.get(item.id) ?? 0)
    );
  };

  return {
    allowed,
    rank: (items: PoolExercise[], usedIds: ReadonlySet<string> = new Set()) =>
      [...items].sort((a, b) => score(b, usedIds) - score(a, usedIds) || a.id.localeCompare(b.id)),
  };
}

type Picker = ReturnType<typeof createPicker>;

/** Ce qu'apporte une série aux muscles qui en ont encore besoin. */
function benefitOf(item: PoolExercise, needs: Needs, initial: Needs, sets: number, request: CoachRequest) {
  let primary = 0;
  let secondary = 0;
  item.groups.forEach((role, group) => {
    const weight = request.priorityGroups.includes(group) ? 1.6 : 1;
    // Un muscle déjà servi passe après ceux qui n'ont encore rien : utile quand le temps est court.
    const freshness = initial[group] > 0 ? 0.2 + 0.8 * (needs[group] / initial[group]) : 0;
    if (role === 'primary') primary = Math.max(primary, weight * freshness * Math.min(needs[group], sets));
    else secondary += weight * Math.max(0, Math.min(needs[group], sets * request.secondaryWeight));
  });
  // Un gros mouvement passe avant une isolation, sans écraser les muscles vraiment en retard.
  return primary <= 0 ? 0 : primary + 0.35 * secondary + (SLOTS[item.slot].kind === 'compound' ? 0.5 : 0);
}

function fillSession(
  name: string,
  focus: Focus,
  sessionNeeds: Needs,
  request: CoachRequest,
  picker: Picker,
  usedIds: ReadonlySet<string>
): SessionPlan {
  const { level, objective, minutes, secondaryWeight } = request;
  const needs = { ...sessionNeeds };
  const maxExercises = level === 'beginner' ? 6 : 8;
  const maxSets = level === 'beginner' ? 3 : 4;
  const defaultSets = minutes <= 20 ? 2 : 3;
  const openSlots = new Set(SLOT_IDS.filter((slot) => HALVES[focus].includes(SLOTS[slot].half)));
  const exercises: PlannedExercise[] = [];
  const best = new Map(
    [...openSlots].map((slot) => [slot, picker.rank(picker.allowed.filter((item) => item.slot === slot), usedIds)[0]])
  );

  while (exercises.length < maxExercises) {
    const candidates = [...openSlots]
      .map((slot) => best.get(slot))
      .filter((item): item is PoolExercise => item !== undefined)
      .map((item) => ({ item, benefit: benefitOf(item, needs, sessionNeeds, defaultSets, request) }))
      .filter(({ benefit }) => benefit >= MIN_BENEFIT)
      .sort((a, b) => b.benefit - a.benefit || SLOT_IDS.indexOf(a.item.slot) - SLOT_IDS.indexOf(b.item.slot));
    if (candidates.length === 0) break;

    const { item } = candidates[0];
    openSlots.delete(item.slot);
    const primaryNeed = Math.max(...[...item.groups].filter(([, role]) => role === 'primary').map(([group]) => needs[group]));
    const isMainStrength = objective === 'strength' && SLOTS[item.slot].kind === 'compound';
    const wanted = Math.min(maxSets, Math.max(2, Math.round(primaryNeed), isMainStrength ? maxSets : 0));
    const sets = minutes <= 20 ? Math.min(2, wanted) : wanted > 3 && !isMainStrength && primaryNeed < 5 ? 3 : wanted;

    // Le temps est une limite ferme : moins de séries, sinon on tente un exercice plus court.
    for (let count = sets; count >= 2; count -= 1) {
      const planned: PlannedExercise = {
        catalogId: item.id,
        slot: item.slot,
        prescription: prescribe(item, count, request),
        rank: exercises.length,
      };
      if (estimateMinutes({ exercises: [...exercises, planned], maxMinutes: minutes }) > minutes) continue;
      exercises.push(planned);
      item.groups.forEach((role, group) => {
        needs[group] -= count * (role === 'primary' ? 1 : secondaryWeight);
      });
      break;
    }
  }

  return { name, exercises: sortForTraining(exercises, request.priorityGroups), maxMinutes: minutes };
}

/** Gros mouvements d'abord, muscles prioritaires en tête, abdominaux à la fin. */
function sortForTraining(exercises: PlannedExercise[], priorityGroups: MuscleGroup[]) {
  const order = ({ catalogId, slot }: PlannedExercise) => {
    const groups = getPoolExercise(catalogId)?.groups;
    const isPriority = priorityGroups.some((group) => groups?.get(group) === 'primary');
    const kind = SLOTS[slot].half === 'core' ? 2 : SLOTS[slot].kind === 'compound' ? 0 : 1;
    return kind * 1000 - (isPriority ? 100 : 0) + SLOT_IDS.indexOf(slot);
  };
  return [...exercises].sort((a, b) => order(a) - order(b));
}

// --- Notes expliquant les choix ---

const labelsOf = (groups: MuscleGroup[]) =>
  groups.map((group) => MUSCLE_GROUPS[group].label.toLocaleLowerCase('fr')).join(', ');

const isPrimaryIn = (sessions: SessionPlan[], group: MuscleGroup) =>
  sessions.some(({ exercises }) =>
    exercises.some(({ catalogId }) => getPoolExercise(catalogId)?.groups.get(group) === 'primary')
  );

function explain(sessions: SessionPlan[], request: CoachRequest, context: TrainingContext, picker: Picker): string[] {
  const notes: string[] = [];
  const gaps = context.gaps.filter((group) => isPrimaryIn(sessions, group)).slice(0, 3);
  if (gaps.length > 0) notes.push(`Muscles en retard ces 4 dernières semaines : ${labelsOf(gaps)}.`);

  const priorities = request.priorityGroups.filter((group) => isPrimaryIn(sessions, group));
  if (priorities.length > 0) notes.push(`Plus de volume pour vos priorités : ${labelsOf(priorities)}.`);

  const impossible = MUSCLE_GROUP_IDS.filter(
    (group) =>
      (request.targets[group].min > 0 || request.priorityGroups.includes(group)) &&
      !picker.allowed.some((item) => item.groups.get(group) === 'primary')
  );
  if (impossible.length > 0) {
    notes.push(`Aucun exercice possible avec votre matériel et vos limites pour : ${labelsOf(impossible)}.`);
  }
  if (request.discomforts.length > 0) {
    const areas = request.discomforts.map((area) => BODY_AREA_LABELS[area].toLocaleLowerCase('fr')).join(', ');
    notes.push(
      `Exercices sollicitant ces zones écartés : ${areas}. Ce tri ne remplace pas un avis médical : si la douleur persiste, consultez un médecin ou un kinésithérapeute.`
    );
  }
  return notes;
}

// --- Points d'entrée ---

export function generateSession(request: CoachRequest, focus: Focus = 'auto'): CoachSession {
  const context = buildContext(request);
  const picker = createPicker(request);
  const goal = weeklyGoal(request, context);
  const inFocus = (group: MuscleGroup) =>
    SLOT_IDS.some(
      (slot) =>
        HALVES[focus].includes(SLOTS[slot].half) &&
        picker.allowed.some((item) => item.slot === slot && item.groups.get(group) === 'primary')
    );
  const perSession = (group: MuscleGroup) => goal[group] / Math.min(3, Math.max(2, request.daysPerWeek));

  const needs = needsFrom((group) => {
    if (!inFocus(group)) return 0;
    const remaining = Math.min(SINGLE_SESSION_SETS, Math.max(0, goal[group] - context.lastWeek[group]));
    if (focus === 'auto') return context.recovering.has(group) ? 0 : remaining;
    // Un choix explicite est respecté, avec moins de volume si le muscle récupère encore.
    return Math.max(remaining, perSession(group)) * (context.recovering.has(group) ? 0.5 : 1);
  });

  const notes: string[] = [];
  let session = fillSession(FOCUS_LABELS[focus], focus, needs, request, picker, new Set());
  if (focus === 'auto' && session.exercises.length < 2) {
    // Semaine déjà bien remplie : une séance d'appoint sur les muscles reposés, sinon sur tous.
    const isRested = MUSCLE_GROUP_IDS.some((group) => goal[group] > 0 && inFocus(group) && !context.recovering.has(group));
    const fallback = needsFrom((group) =>
      inFocus(group) && !(isRested && context.recovering.has(group)) ? perSession(group) / (isRested ? 1 : 2) : 0
    );
    session = fillSession(FOCUS_LABELS.auto, focus, fallback, request, picker, new Set());
    notes.push(
      isRested
        ? 'Votre volume de la semaine est déjà atteint : cette séance est un complément.'
        : 'Tous vos muscles ont travaillé hier ou aujourd’hui : un jour de repos serait un bon choix. Voici une séance allégée.'
    );
  }

  const resting = [...context.recovering].filter((group) => goal[group] > 0 && inFocus(group));
  if (resting.length > 0) {
    notes.push(
      focus === 'auto' && !resting.some((group) => isPrimaryIn([session], group))
        ? `Laissés au repos, car travaillés depuis moins de 48 h : ${labelsOf(resting)}.`
        : `Encore en récupération, volume réduit : ${labelsOf(resting)}.`
    );
  }
  // Une priorité absente doit s'expliquer, sinon le questionnaire semble ignoré.
  const absent = request.priorityGroups.filter(
    (group) => inFocus(group) && !context.recovering.has(group) && !isPrimaryIn([session], group)
  );
  const served = absent.filter((group) => needs[group] < MIN_BENEFIT);
  const postponed = absent.filter((group) => needs[group] >= MIN_BENEFIT);
  if (served.length > 0) notes.push(`Priorités déjà assez travaillées ces 7 derniers jours : ${labelsOf(served)}.`);
  if (postponed.length > 0) notes.push(`Priorités à caser dans une autre séance, faute de temps : ${labelsOf(postponed)}.`);

  if (focus === 'auto') session = { ...session, name: nameSession(session) };
  return { session, notes: [...explain([session], request, context, picker), ...notes] };
}

/** Nom d'une séance automatique d'après ce qu'elle contient vraiment. */
function nameSession({ exercises }: SessionPlan): string {
  const halves = new Set<string>(exercises.map(({ slot }) => SLOTS[slot].half));
  const hasUpper = halves.has('push') || halves.has('pull');
  if (halves.has('lower')) return FOCUS_LABELS[hasUpper ? 'full' : 'lower'];
  if (!hasUpper) return 'Abdominaux';
  return FOCUS_LABELS[halves.has('push') && halves.has('pull') ? 'upper' : halves.has('push') ? 'push' : 'pull'];
}

export function generateProgram(request: CoachRequest, weekCount: number): CoachProgram {
  const context = buildContext(request);
  const picker = createPicker(request);
  const goal = weeklyGoal(request, context);
  const split = WEEK_SPLITS[Math.min(6, Math.max(1, Math.round(request.daysPerWeek)))];
  const done = needsFrom(() => 0);
  const usedIds = new Set<string>();

  const trains = (focus: Focus, group: MuscleGroup) =>
    picker.allowed.some((item) => HALVES[focus].includes(SLOTS[item.slot].half) && item.groups.get(group) === 'primary');

  const sessions = split.map((focus, index) => {
    // Le volume restant est réparti sur les jours qui peuvent encore travailler ce muscle.
    const needs = needsFrom((group) => {
      const daysLeft = split.slice(index).filter((other) => trains(other, group)).length;
      if (daysLeft === 0 || !trains(focus, group)) return 0;
      return Math.min(MAX_SESSION_SETS_PER_GROUP, Math.max(0, goal[group] - done[group]) / daysLeft);
    });
    const sameFocus = split.filter((other) => other === focus).length;
    const letter = String.fromCharCode(65 + split.slice(0, index).filter((other) => other === focus).length);
    const session = fillSession(
      `${FOCUS_LABELS[focus]}${sameFocus > 1 ? ` ${letter}` : ''}`,
      focus,
      needs,
      request,
      picker,
      usedIds
    );
    session.exercises.forEach(({ catalogId, prescription }) => {
      usedIds.add(catalogId);
      getPoolExercise(catalogId)?.groups.forEach((role, group) => {
        done[group] += prescription.sets * (role === 'primary' ? 1 : request.secondaryWeight);
      });
    });
    return session;
  }).filter((session) => session.exercises.length > 0);

  const notes = explain(sessions, request, context, picker);
  const short = MUSCLE_GROUP_IDS.filter(
    (group) => done[group] < request.targets[group].min && split.some((focus) => trains(focus, group))
  );
  if (short.length > 0) {
    notes.push(
      `Avec ${split.length} × ${request.minutes} min par semaine, ces muscles restent sous leur cible : ${labelsOf(short)}. Allongez les séances ou ajoutez un jour pour les atteindre.`
    );
  }
  return { sessions, weeks: buildWeeks(weekCount, request.level), notes };
}

/** Remplacements possibles, du plus proche au plus éloigné, qui tiennent dans le temps demandé. */
export function listReplacements(session: SessionPlan, catalogId: string, request: CoachRequest, limit = 6): PoolExercise[] {
  const current = getPoolExercise(catalogId);
  if (!current) return [];
  const picker = createPicker({ ...request, seed: 0 });
  const mainGroups = [...current.groups].filter(([, role]) => role === 'primary').map(([group]) => group);
  const present = new Set(session.exercises.map((item) => item.catalogId));
  const candidates = picker.allowed.filter((item) => !present.has(item.id));
  const sameSlot = candidates.filter((item) => item.slot === current.slot);
  const sameMuscle = candidates.filter(
    (item) => item.slot !== current.slot && mainGroups.some((group) => item.groups.get(group) === 'primary')
  );
  return [...picker.rank(sameSlot), ...picker.rank(sameMuscle)]
    .filter((item) => replaceExercise(session, catalogId, item.id, request) !== undefined)
    .slice(0, limit);
}

/** Remplace un exercice en gardant ses séries ; en retire si le nouveau est plus long. `undefined` si rien ne tient. */
export function replaceExercise(
  session: SessionPlan,
  catalogId: string,
  nextId: string,
  request: CoachRequest
): SessionPlan | undefined {
  const next = getPoolExercise(nextId);
  const current = session.exercises.find((item) => item.catalogId === catalogId);
  if (!next || !current) return undefined;

  for (let sets = current.prescription.sets; sets >= 2; sets -= 1) {
    const exercises = session.exercises.map((item) =>
      item === current
        ? { ...item, catalogId: nextId, slot: next.slot, prescription: prescribe(next, sets, { ...request, minutes: session.maxMinutes }) }
        : item
    );
    if (estimateMinutes({ exercises, maxMinutes: session.maxMinutes }) <= session.maxMinutes) return { ...session, exercises };
  }
  return undefined;
}

export { shortenSession };
