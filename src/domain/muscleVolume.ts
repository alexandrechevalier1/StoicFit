import { getCatalogExercise } from '../data/catalog';
import type { CatalogExercise, SetLog } from '../models';
import { addDaysToDateKey, getLocalDateKey } from '../utils/nutritionDate';
import { workingSets } from '../utils/workoutHistory';
import { nameKey } from './exerciseMatching';
import { getExerciseGroups, MUSCLE_GROUP_IDS, type MuscleGroup, type MuscleRole } from './muscleGroups';

export const DEFAULT_SECONDARY_WEIGHT = 0.5;

/** Un effort d'endurance ou un saut n'est pas comparable à une série de musculation. */
const NOT_COUNTED_CATEGORIES = new Set(['cardio', 'plyometrics']);

/** Série de travail prête à être comptée. */
export interface CountedSet {
  log: SetLog;
  dateKey: string;
  exercise: CatalogExercise;
  groups: Map<MuscleGroup, MuscleRole>;
}

export interface PreparedSets {
  /** Toutes les séries de travail valides, y compris celles dont les muscles sont inconnus. */
  all: { log: SetLog; dateKey: string }[];
  counted: CountedSet[];
  /** Séries de travail dont l'exercice n'est pas rattaché au catalogue : muscles inconnus. */
  unlinked: { log: SetLog; dateKey: string }[];
  /** Jour de la toute première série de travail. */
  firstDateKey?: string;
}

/** Écarte échauffements, séries vides et dates futures, puis retrouve les muscles de chaque série. */
export function prepareSets(setLogs: SetLog[], todayKey: string): PreparedSets {
  const result: PreparedSets = { all: [], counted: [], unlinked: [] };

  for (const log of workingSets(setLogs)) {
    const date = new Date(log.date);
    if (!(log.reps > 0) || Number.isNaN(date.getTime())) continue;
    const dateKey = getLocalDateKey(date);
    if (dateKey > todayKey) continue;
    result.all.push({ log, dateKey });
    if (!result.firstDateKey || dateKey < result.firstDateKey) result.firstDateKey = dateKey;

    const exercise = getCatalogExercise(log.catalogId);
    if (!exercise) result.unlinked.push({ log, dateKey });
    else if (!NOT_COUNTED_CATEGORIES.has(exercise.category)) {
      result.counted.push({ log, dateKey, exercise, groups: getExerciseGroups(exercise) });
    }
  }

  return result;
}

const dayNumber = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

/** Nombre de jours de `from` à `to`. */
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

export interface ExerciseContribution {
  key: string;
  name: string;
  role: MuscleRole;
  /** Séries réalisées (non pondérées). */
  sets: number;
}

export interface GroupVolume {
  /** Séries pondérées sur la période. */
  totalSets: number;
  weeklySets: number;
  /** Jours différents où le muscle est travaillé en muscle principal. */
  directDays: number;
  exercises: ExerciseContribution[];
}

export interface MuscleVolumeReport {
  groups: Record<MuscleGroup, GroupVolume>;
  /** Jours réellement pris en compte : moins que la période quand l'historique est plus court. */
  days: number;
  countedSets: number;
  unlinkedSets: number;
}

const setWeight = (role: MuscleRole | undefined, secondaryWeight: number) =>
  role === 'primary' ? 1 : role === 'secondary' ? secondaryWeight : 0;

/** Séries par muscle et par semaine, sur les `periodDays` derniers jours (aujourd'hui compris). */
export function computeMuscleVolume(
  prepared: PreparedSets,
  todayKey: string,
  periodDays: number,
  secondaryWeight = DEFAULT_SECONDARY_WEIGHT
): MuscleVolumeReport {
  // Sans cela, quelqu'un qui note ses séances depuis 10 jours verrait son volume divisé par 3 mois.
  const historyDays = prepared.firstDateKey ? daysBetween(prepared.firstDateKey, todayKey) + 1 : 0;
  const days = Math.min(periodDays, Math.max(7, historyDays));
  const startKey = addDaysToDateKey(todayKey, 1 - days);
  const inPeriod = prepared.counted.filter((set) => set.dateKey >= startKey);

  const groups = Object.fromEntries(
    MUSCLE_GROUP_IDS.map((group) => {
      let totalSets = 0;
      const directDays = new Set<string>();
      const exercises = new Map<string, ExerciseContribution>();

      for (const { log, dateKey, exercise, groups: roles } of inPeriod) {
        const role = roles.get(group);
        if (!role) continue;
        totalSets += setWeight(role, secondaryWeight);
        if (role === 'primary') directDays.add(dateKey);
        const entry = exercises.get(exercise.id) ?? { key: exercise.id, name: log.exerciseName, role, sets: 0 };
        entry.sets += 1;
        exercises.set(exercise.id, entry);
      }

      const volume: GroupVolume = {
        totalSets,
        weeklySets: (totalSets * 7) / days,
        directDays: directDays.size,
        exercises: [...exercises.values()].sort(
          (a, b) =>
            setWeight(b.role, secondaryWeight) * b.sets - setWeight(a.role, secondaryWeight) * a.sets ||
            b.sets - a.sets
        ),
      };
      return [group, volume];
    })
  ) as Record<MuscleGroup, GroupVolume>;

  return {
    groups,
    days,
    countedSets: inPeriod.length,
    unlinkedSets: prepared.unlinked.filter((set) => set.dateKey >= startKey).length,
  };
}

export interface WeeklyPoint {
  /** Premier des 7 jours. */
  startKey: string;
  sets: number;
}

/** Volume par tranche de 7 jours, la dernière se terminant aujourd'hui (jamais de semaine entamée). */
export function computeGroupTrend(
  prepared: PreparedSets,
  group: MuscleGroup,
  todayKey: string,
  weeks = 8,
  secondaryWeight = DEFAULT_SECONDARY_WEIGHT
): WeeklyPoint[] {
  const points = Array.from({ length: weeks }, (_, index) => ({
    startKey: addDaysToDateKey(todayKey, 1 - 7 * (weeks - index)),
    sets: 0,
  }));
  for (const { dateKey, groups } of prepared.counted) {
    const index = weeks - 1 - Math.floor(daysBetween(dateKey, todayKey) / 7);
    if (index >= 0) points[index].sets += setWeight(groups.get(group), secondaryWeight);
  }
  return points;
}

export interface LastSession {
  dateKey: string;
  role: MuscleRole;
  sets: number;
}

/** Dernier jour où le muscle a travaillé, en principal de préférence. */
export function findLastSession(prepared: PreparedSets, group: MuscleGroup): LastSession | undefined {
  for (const role of ['primary', 'secondary'] as const) {
    const sets = prepared.counted.filter((set) => set.groups.get(group) === role);
    if (sets.length === 0) continue;
    const dateKey = sets.reduce((latest, set) => (set.dateKey > latest ? set.dateKey : latest), '');
    return { dateKey, role, sets: sets.filter((set) => set.dateKey === dateKey).length };
  }
  return undefined;
}

/** Regroupe les séries d'un même mouvement : par fiche du catalogue, sinon par nom. */
export const exerciseKeyOf = (log: SetLog) => (getCatalogExercise(log.catalogId) ? `#${log.catalogId}` : nameKey(log.exerciseName));
