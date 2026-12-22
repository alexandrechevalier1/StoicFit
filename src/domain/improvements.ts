import type { MovementFamily, SetLog } from '../models';
import { pluralize } from '../utils/confirm';
import { formatLoad, formatWeight } from '../utils/format';
import { addDaysToDateKey } from '../utils/nutritionDate';
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, type MuscleGroup } from './muscleGroups';
import { computeMuscleVolume, daysBetween, exerciseKeyOf, type MuscleVolumeReport, type PreparedSets } from './muscleVolume';
import type { TrainingObjective, VolumeTargets } from './volumeTargets';

export type ImprovementKind =
  | 'loadJump'
  | 'volumeJump'
  | 'neglected'
  | 'pushPull'
  | 'upperLower'
  | 'farFromFailure'
  | 'stagnation'
  | 'frequency';

export interface Improvement {
  kind: ImprovementKind;
  title: string;
  /** Constat chiffré, calculé sur l'historique. */
  fact: string;
  reason: string;
  action: string;
  group?: MuscleGroup;
}

export type ImprovementReport =
  | { status: 'insufficient'; message: string }
  | {
      status: 'ready';
      improvements: Improvement[];
      /** Ce que l'app n'a pas pu évaluer, et ce qu'il faudrait noter pour y arriver. */
      notes: string[];
    };

export interface ImprovementContext {
  targets: VolumeTargets;
  objective: TrainingObjective;
  secondaryWeight: number;
  /** Séances par semaine prévues dans le profil. */
  plannedDaysPerWeek?: number;
}

export const ANALYSIS_DAYS = 28;
export const MAX_IMPROVEMENTS = 3;

// Seuils des règles, réunis ici pour être ajustés sans chercher dans le code.
const MIN_HISTORY_DAYS = 14;
const MIN_TRAINING_DAYS = 4;
const MIN_SETS = 20;
const MAX_UNLINKED_SHARE = 0.3;
/** En dessous de cette part du minimum, un muscle est considéré comme délaissé. */
const NEGLECTED_RATIO = 0.6;
const MIN_BALANCE_SETS = 16;
const PUSH_PULL_RATIO = 1.5;
const LOWER_SHARE_MIN = 0.25;
const LOWER_SHARE_MAX = 0.65;
const FAR_RIR = 4;
const FAR_SHARE = 0.5;
export const MIN_RIR_SETS = 8;
const STAGNATION_WINDOW_DAYS = 42;
const STAGNATION_MIN_SESSIONS = 5;
const STAGNATION_MIN_SPAN_DAYS = 21;
const STAGNATION_GAIN = 1.01;
const LOAD_JUMP_RATIO = 1.1;
const LOAD_JUMP_MIN_KG = 5;
const VOLUME_JUMP_RATIO = 1.5;
const VOLUME_JUMP_MIN_SETS = 10;
const CROWDED_SETS_PER_DAY = 10;
/** Hausse de volume proposée d'une semaine à l'autre. */
const MAX_ADDED_SETS = 4;

const PUSH_FAMILIES = new Set<MovementFamily>(['HP', 'PS', 'DI', 'FL', 'VP']);
const PULL_FAMILIES = new Set<MovementFamily>(['PU', 'RW', 'RD']);
const PUSH_GROUPS: MuscleGroup[] = ['chest', 'shoulders', 'triceps'];
const PULL_GROUPS: MuscleGroup[] = ['back'];

/** « 7,5 » : une décimale, comme partout où l'on affiche un nombre de séries. */
export const formatSets = (sets: number) => formatWeight(Math.round(sets * 10) / 10);

const percent = (share: number) => `${Math.round(share * 100)} %`;
const formatSet = (log: SetLog) => `${log.reps} × ${formatLoad(log.weightKg, log.bodyweight)}`;

type Scored = Improvement & { score: number };
type DatedSet = PreparedSets['all'][number];

/** Séries comparables entre elles : sans le cardio ni les sauts, dont reps et charge n’ont pas le même sens. */
const liftingSets = ({ counted, unlinked }: PreparedSets): DatedSet[] => [...counted, ...unlinked];

/** Poids fictif des exercices au poids du corps : seule l'évolution relative est utilisée. */
const ASSUMED_BODY_WEIGHT_KG = 75;

/** Charge maximale estimée (formule d'Epley), pour comparer des séries de reps différentes. */
const strengthScore = ({ weightKg, reps, bodyweight }: SetLog) =>
  ((bodyweight || weightKg <= 0 ? ASSUMED_BODY_WEIGHT_KG : 0) + weightKg) * (1 + reps / 30);

const bestOf = (sets: DatedSet[], score: (log: SetLog) => number) =>
  sets.reduce((best, set) => (score(set.log) > score(best.log) ? set : best));

function groupByExercise(sets: DatedSet[]): DatedSet[][] {
  const byExercise = new Map<string, DatedSet[]>();
  sets.forEach((set) => {
    const key = exerciseKeyOf(set.log);
    byExercise.set(key, [...(byExercise.get(key) ?? []), set]);
  });
  return [...byExercise.values()];
}

const highest = (candidates: Scored[]): Scored | undefined =>
  candidates.reduce<Scored | undefined>((best, item) => (!best || item.score > best.score ? item : best), undefined);

// --- Règles : chacune renvoie au plus un constat, avec un score de priorité ---

function findLoadJump(prepared: PreparedSets, todayKey: string): Scored | undefined {
  const recentStart = addDaysToDateKey(todayKey, -6);
  const previousStart = addDaysToDateKey(todayKey, -34);
  const weighted = liftingSets(prepared).filter(({ log, dateKey }) => !log.bodyweight && log.weightKg > 0 && dateKey >= previousStart);

  return highest(
    groupByExercise(weighted).flatMap((sets): Scored[] => {
      const recent = sets.filter((set) => set.dateKey >= recentStart);
      const previous = sets.filter((set) => set.dateKey < recentStart);
      // Au tout début, une charge qui grimpe vite est normale : on cherche encore son poids de travail.
      if (recent.length === 0 || new Set(previous.map((set) => set.dateKey)).size < 3) return [];

      const now = bestOf(recent, (log) => log.weightKg).log;
      const before = bestOf(previous, (log) => log.weightKg).log;
      const ratio = now.weightKg / before.weightKg;
      const estimatedRatio =
        strengthScore(bestOf(recent, strengthScore).log) / strengthScore(bestOf(previous, strengthScore).log);
      // Plus lourd mais beaucoup moins de reps = simple changement de format, pas une hausse.
      if (ratio <= LOAD_JUMP_RATIO || estimatedRatio <= LOAD_JUMP_RATIO || now.weightKg - before.weightKg < LOAD_JUMP_MIN_KG) {
        return [];
      }
      return [
        {
          kind: 'loadJump',
          score: 90 + Math.min(10, (ratio - 1) * 20),
          title: `Hausse rapide : ${now.exerciseName}`,
          fact: `${formatWeight(now.weightKg)} kg ces 7 derniers jours, contre ${formatWeight(before.weightKg)} kg au maximum les 4 semaines d’avant (+${percent(ratio - 1)}).`,
          reason: 'Tendons et articulations s’adaptent moins vite que les muscles : une hausse brusque laisse peu de marge.',
          action: `Restez autour de ${formatWeight(now.weightKg)} kg jusqu’à ce que toutes vos séries soient propres, puis montez par petits paliers de 2 à 5 %.`,
        },
      ];
    })
  );
}

function findVolumeJump(prepared: PreparedSets, todayKey: string): Scored | undefined {
  const { firstDateKey } = prepared;
  if (!firstDateKey || daysBetween(firstDateKey, todayKey) < 27) return undefined;
  const ages = liftingSets(prepared).map((set) => daysBetween(set.dateKey, todayKey));
  const recent = ages.filter((age) => age < 7).length;
  const previousWeekly = ages.filter((age) => age >= 7 && age < 28).length / 3;
  if (recent <= previousWeekly * VOLUME_JUMP_RATIO || recent - previousWeekly < VOLUME_JUMP_MIN_SETS) return undefined;
  return {
    kind: 'volumeJump',
    score: 88,
    title: 'Volume en forte hausse',
    fact: `${recent} séries ces 7 derniers jours, contre ${formatSets(previousWeekly)} par semaine en moyenne les 3 semaines d’avant.`,
    reason: 'La fatigue s’accumule plus vite que les progrès quand le volume grimpe d’un coup.',
    action: `Visez environ ${Math.round(Math.max(previousWeekly * 1.2, previousWeekly + MAX_ADDED_SETS))} séries la semaine prochaine, puis augmentez peu à peu.`,
  };
}

function findNeglected(volume: MuscleVolumeReport, targets: VolumeTargets, avoidMoreVolume: boolean): Scored | undefined {
  const behind = MUSCLE_GROUP_IDS.map((group) => ({
    group,
    sets: volume.groups[group].weeklySets,
    ratio: targets[group].min > 0 ? volume.groups[group].weeklySets / targets[group].min : 1,
  }))
    .filter(({ ratio }) => ratio < NEGLECTED_RATIO)
    // À retard égal, le plus gros déficit d'abord (les grands groupes passent devant les petits).
    .sort((a, b) => a.ratio - b.ratio || targets[b.group].min - targets[a.group].min);
  if (behind.length === 0) return undefined;

  const [{ group, sets, ratio }, ...others] = behind;
  const { min, max } = targets[group];
  const label = MUSCLE_GROUPS[group].label;
  const added = Math.max(1, Math.min(MAX_ADDED_SETS, Math.ceil(min - sets)));
  const known = volume.groups[group].exercises.find((exercise) => exercise.role === 'primary');
  const also = others.slice(0, 2).map((item) => MUSCLE_GROUPS[item.group].label.toLocaleLowerCase('fr'));

  return {
    kind: 'neglected',
    group,
    score: 70 + 18 * (1 - ratio),
    title: `${label} : volume trop faible`,
    fact:
      `${formatSets(sets)} ${sets >= 2 ? 'séries' : 'série'} par semaine sur les ${volume.days} derniers jours, pour une cible de ${min} à ${max}.` +
      (also.length > 0 ? ` Aussi en retrait : ${also.join(', ')}.` : ''),
    reason: 'En dessous de ce volume, ce muscle a peu de raisons de progresser au même rythme que les autres.',
    action:
      `Ajoutez ${pluralize(added, 'série')} par semaine` +
      (known ? `, par exemple avec « ${known.name} »` : ', avec un exercice qui le cible directement') +
      (avoidMoreVolume ? ', à la place de séries d’un muscle déjà bien travaillé.' : ', puis réévaluez dans 3 à 4 semaines.'),
  };
}

function findPushPull(prepared: PreparedSets, startKey: string): (Scored & { lacking: MuscleGroup[] }) | undefined {
  const recent = prepared.counted.filter((set) => set.dateKey >= startKey);
  const push = recent.filter((set) => PUSH_FAMILIES.has(set.exercise.family)).length;
  const pull = recent.filter((set) => PULL_FAMILIES.has(set.exercise.family)).length;
  const low = Math.min(push, pull);
  const high = Math.max(push, pull);
  if (push + pull < MIN_BALANCE_SETS || high <= low * PUSH_PULL_RATIO) return undefined;

  const lacksPull = pull < push;
  return {
    kind: 'pushPull',
    lacking: lacksPull ? PULL_GROUPS : PUSH_GROUPS,
    score: 66 + 12 * (1 - low / high),
    title: lacksPull ? 'Plus de poussée que de tirage' : 'Plus de tirage que de poussée',
    fact: `${push} séries de poussée (développés, pompes, dips) pour ${pull} de tirage (tractions, rowings) en 4 semaines.`,
    reason: 'Garder les deux proches aide à développer le haut du corps de façon équilibrée.',
    action: lacksPull
      ? 'Ajoutez 2 à 3 séries de rowing ou de tractions à votre prochaine séance de haut du corps, ou remplacez une poussée par un tirage.'
      : 'Ajoutez 2 à 3 séries de développé ou de pompes à votre prochaine séance de haut du corps, ou remplacez un tirage par une poussée.',
  };
}

function findUpperLower(prepared: PreparedSets, startKey: string): (Scored & { lacking: MuscleGroup[] }) | undefined {
  let upper = 0;
  let lower = 0;
  prepared.counted.forEach(({ dateKey, groups }) => {
    if (dateKey < startKey) return;
    const halves = [...groups].filter(([, role]) => role === 'primary').map(([group]) => MUSCLE_GROUPS[group].half);
    if (halves.includes('lower')) lower += 1;
    else if (halves.includes('upper')) upper += 1;
  });
  const total = upper + lower;
  if (total < MIN_BALANCE_SETS) return undefined;
  const lowerShare = lower / total;
  if (lowerShare >= LOWER_SHARE_MIN && lowerShare <= LOWER_SHARE_MAX) return undefined;

  const lacksLower = lowerShare < LOWER_SHARE_MIN;
  return {
    kind: 'upperLower',
    lacking: MUSCLE_GROUP_IDS.filter((group) => MUSCLE_GROUPS[group].half === (lacksLower ? 'lower' : 'upper')),
    score: 64 + 12 * (lacksLower ? 1 - lowerShare / LOWER_SHARE_MIN : (lowerShare - LOWER_SHARE_MAX) / (1 - LOWER_SHARE_MAX)),
    title: lacksLower ? 'Bas du corps en retrait' : 'Haut du corps en retrait',
    fact: `${upper} séries pour le haut du corps et ${lower} pour le bas en 4 semaines, soit ${percent(lowerShare)} pour le bas.`,
    reason: lacksLower
      ? 'Les jambes et les fessiers sont les plus gros muscles du corps : ils ont besoin de leur propre volume.'
      : 'Le haut du corps regroupe beaucoup de muscles, qui se partagent ici peu de séries.',
    action: lacksLower
      ? 'Réservez une séance par semaine au bas du corps, ou commencez une séance sur deux par un squat ou un soulevé de terre.'
      : 'Réservez une séance par semaine au haut du corps, avec une poussée et un tirage.',
  };
}

function findFarFromFailure(recent: DatedSet[], objective: TrainingObjective): Scored | undefined {
  const rated = recent.filter((set) => set.log.rir !== undefined);
  // En force ou en entretien, garder de la marge est souvent voulu.
  if (objective !== 'muscle' || rated.length < MIN_RIR_SETS) return undefined;
  const far = rated.filter((set) => (set.log.rir ?? 0) >= FAR_RIR).length;
  const share = far / rated.length;
  if (share < FAR_SHARE) return undefined;
  return {
    kind: 'farFromFailure',
    score: 62 + 15 * share,
    title: 'Séries souvent trop faciles',
    fact: `${far} séries sur ${rated.length} notées se terminent avec ${FAR_RIR} répétitions ou plus en réserve (${percent(share)}).`,
    reason: 'Pour prendre du muscle, une série compte surtout quand ses dernières répétitions deviennent difficiles.',
    action:
      'Terminez la plupart de vos séries avec 1 à 3 répétitions en réserve : ajoutez 1 ou 2 reps, ou un peu de charge. Aller à l’échec à chaque série n’est pas nécessaire.',
  };
}

function findStagnation(prepared: PreparedSets, todayKey: string, objective: TrainingObjective): Scored | undefined {
  if (objective === 'maintenance') return undefined;
  const startKey = addDaysToDateKey(todayKey, 1 - STAGNATION_WINDOW_DAYS);
  const activeSince = addDaysToDateKey(todayKey, -13);

  return highest(
    groupByExercise(liftingSets(prepared).filter((set) => set.dateKey >= startKey)).flatMap((sets): Scored[] => {
      const days = [...new Set(sets.map((set) => set.dateKey))].sort();
      const lastDay = days[days.length - 1];
      const span = daysBetween(days[0], lastDay);
      if (days.length < STAGNATION_MIN_SESSIONS || span < STAGNATION_MIN_SPAN_DAYS || lastDay < activeSince) return [];

      const recentStart = days[days.length - 3];
      const before = bestOf(sets.filter((set) => set.dateKey < recentStart), strengthScore).log;
      const now = bestOf(sets.filter((set) => set.dateKey >= recentStart), strengthScore).log;
      const gain = strengthScore(now) / strengthScore(before);
      if (gain > STAGNATION_GAIN) return [];

      const isDropping = gain < 0.95;
      return [
        {
          kind: 'stagnation',
          score: 58 + Math.min(14, days.length) + (isDropping ? 6 : 0),
          title: `${isDropping ? 'En recul' : 'Plateau'} : ${now.exerciseName}`,
          fact: `Meilleure série des 3 dernières séances : ${formatSet(now)}, contre ${formatSet(before)} auparavant (${days.length} séances en ${Math.max(1, Math.round(span / 7))} semaines).`,
          reason: isDropping
            ? 'Une baisse sur plusieurs séances vient souvent d’un manque de récupération plutôt que d’un manque d’effort.'
            : 'Sans charge, répétition ou série en plus, le muscle n’a plus de raison de s’adapter.',
          action: isDropping
            ? 'Allégez pendant une semaine (environ 10 % de charge et une série en moins), puis remontez progressivement.'
            : 'Gardez la même charge et ajoutez une répétition par série à chaque séance. Une fois 2 reps gagnées partout, augmentez de 2 à 5 %.',
        },
      ];
    })
  );
}

function findFrequency(
  recent: DatedSet[],
  volume: MuscleVolumeReport,
  plannedDaysPerWeek: number | undefined
): Scored | undefined {
  const weeks = volume.days / 7;
  const candidates: Scored[] = [];

  const trainedPerWeek = new Set(recent.map((set) => set.dateKey)).size / weeks;
  if (plannedDaysPerWeek && plannedDaysPerWeek >= 2 && trainedPerWeek < plannedDaysPerWeek * 0.6) {
    candidates.push({
      kind: 'frequency',
      score: 74,
      title: 'Moins de séances que prévu',
      fact: `${formatSets(trainedPerWeek)} ${trainedPerWeek >= 2 ? 'jours' : 'jour'} d’entraînement par semaine en moyenne, pour ${plannedDaysPerWeek} prévus dans votre profil.`,
      reason: 'La régularité pèse plus sur les progrès que le contenu exact de chaque séance.',
      action: `Bloquez à l’avance ${Math.min(plannedDaysPerWeek, Math.floor(trainedPerWeek) + 1)} créneaux la semaine prochaine, même courts, ou ajustez l’objectif de votre profil.`,
    });
  }

  for (const group of MUSCLE_GROUP_IDS) {
    const { totalSets, directDays } = volume.groups[group];
    const perWeek = directDays / weeks;
    const perDay = directDays > 0 ? totalSets / directDays : 0;
    if (perWeek === 0 || perWeek >= 1.5 || perDay < CROWDED_SETS_PER_DAY) continue;
    candidates.push({
      kind: 'frequency',
      group,
      score: 56 + Math.min(12, perDay - CROWDED_SETS_PER_DAY),
      title: `${MUSCLE_GROUPS[group].label} : tout sur une séance`,
      fact: `Environ ${formatSets(perDay)} séries par séance, ${formatSets(perWeek)} fois par semaine.`,
      reason: 'Au-delà d’une dizaine de séries pour un même muscle, les dernières sont faites fatigué et rapportent moins.',
      action: 'Gardez le même volume, mais répartissez-le sur 2 séances espacées d’au moins 48 heures.',
    });
  }
  return highest(candidates);
}

/**
 * Trois priorités au maximum, tirées des 4 dernières semaines. Uniquement des calculs locaux :
 * mêmes données, mêmes conseils, sans connexion.
 */
export function analyzeImprovements(
  prepared: PreparedSets,
  todayKey: string,
  { targets, objective, secondaryWeight, plannedDaysPerWeek }: ImprovementContext
): ImprovementReport {
  const startKey = addDaysToDateKey(todayKey, 1 - ANALYSIS_DAYS);
  const recent = prepared.all.filter((set) => set.dateKey >= startKey);
  const volume = computeMuscleVolume(prepared, todayKey, ANALYSIS_DAYS, secondaryWeight);
  const trainingDays = new Set(recent.map((set) => set.dateKey)).size;
  const insufficient = (message: string): ImprovementReport => ({ status: 'insufficient', message });

  if (!prepared.firstDateKey) return insufficient('Enregistrez vos premières séries : l’analyse démarre après 2 semaines de suivi.');
  if (recent.length === 0) return insufficient('Aucune série depuis 4 semaines : l’analyse reprendra avec vos prochaines séances.');
  if (volume.unlinkedSets / recent.length > MAX_UNLINKED_SHARE) {
    return insufficient(
      `${volume.unlinkedSets} séries sur ${recent.length} viennent d’exercices sans fiche associée : leurs muscles sont inconnus. Associez-les pour obtenir une analyse fiable.`
    );
  }
  const historyDays = daysBetween(prepared.firstDateKey, todayKey) + 1;
  if (historyDays < MIN_HISTORY_DAYS || trainingDays < MIN_TRAINING_DAYS || volume.countedSets < MIN_SETS) {
    return insufficient(
      `Pas encore assez de données pour des conseils fiables : ${pluralize(volume.countedSets, 'série')} de musculation sur ${pluralize(trainingDays, 'jour')} en 4 semaines. Il en faut au moins ${MIN_SETS} sur ${MIN_TRAINING_DAYS} jours, avec 2 semaines de recul.`
    );
  }

  const volumeJump = findVolumeJump(prepared, todayKey);
  const neglected = findNeglected(volume, targets, volumeJump !== undefined);
  // Un muscle délaissé explique déjà le déséquilibre du même côté : on ne dit pas deux fois la même chose.
  const balances = [findPushPull(prepared, startKey), findUpperLower(prepared, startKey)].flatMap((item) => {
    if (!item || (neglected?.group && item.lacking.includes(neglected.group))) return [];
    const { lacking: _lacking, ...improvement } = item;
    return [improvement];
  });

  const found = [
    findLoadJump(prepared, todayKey),
    volumeJump,
    neglected,
    ...balances,
    findFarFromFailure(recent, objective),
    findStagnation(prepared, todayKey, objective),
    findFrequency(recent, volume, plannedDaysPerWeek),
  ]
    .filter((item): item is Scored => item !== undefined)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_IMPROVEMENTS);

  const notes: string[] = [];
  const ratedSets = recent.filter((set) => set.log.rir !== undefined).length;
  if (objective === 'muscle' && ratedSets < MIN_RIR_SETS) {
    notes.push(
      `Proximité de l’échec non évaluée : ${pluralize(ratedSets, 'série notée', 'séries notées')} sur ${MIN_RIR_SETS} nécessaires. Indiquez vos répétitions en réserve à la saisie.`
    );
  }
  if (volume.unlinkedSets > 0) {
    notes.push(`${pluralize(volume.unlinkedSets, 'série')} sans fiche associée non prise${volume.unlinkedSets > 1 ? 's' : ''} en compte.`);
  }

  return { status: 'ready', improvements: found.map(({ score: _score, ...item }) => item), notes };
}
