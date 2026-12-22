import { getCatalogExercise } from '../../data/catalog';
import type { Equipment, Prescription, SetLog } from '../../models';
import { getLocalDateKey } from '../../utils/nutritionDate';
import { workingSets } from '../../utils/workoutHistory';
import { daysBetween } from '../muscleVolume';
import type { LoadedGear } from './constraints';
import { getPoolExercise } from './pool';

export type MaxLoads = Partial<Record<LoadedGear, number>>;

export type LoadSuggestion =
  /** Charge calculée d'après l'historique ; les reps peuvent être ajustées si le matériel est limité. */
  | { kind: 'weight'; weightKg: number; repMin: number; repMax: number; isCapped: boolean }
  | { kind: 'bodyweight'; repMin: number; repMax: number }
  /** Aucun historique : à trouver en commençant léger. */
  | { kind: 'unknown'; repMin: number; repMax: number };

const RECENT_SESSIONS = 3;
const HISTORY_DAYS = 120;
const BREAK_DAYS = 28;
const AFTER_BREAK_FACTOR = 0.9;
/** Au-delà, l'estimation à partir des répétitions devient trop incertaine. */
const MAX_RELIABLE_REPS = 15;
const MAX_REPS = 25;

const LOADED_GEAR: Partial<Record<Equipment, LoadedGear>> = {
  dumbbell: 'dumbbell',
  barbell: 'barbell',
  ezBar: 'barbell',
  kettlebell: 'kettlebell',
};

const stepFor = (equipment: Equipment, weightKg: number) => {
  if (equipment === 'dumbbell') return weightKg < 10 ? 1 : 2;
  return equipment === 'kettlebell' ? 4 : 2.5;
};

const roundDown = (weightKg: number, step: number) => Math.floor(weightKg / step + 1e-6) * step;

/** Reps possibles jusqu'à l'échec. Sans RIR noté, on suppose qu'il ne restait rien : estimation prudente. */
const repsToFailure = (log: SetLog) => log.reps + (log.rir ?? 0);

/** Se fait au poids du corps. Dans la sélection du coach, « autre » (sangles, barres à dips…) aussi. */
const isUnloaded = (id: string, equipment: Equipment) =>
  equipment === 'bodyweight' || (['other', 'swissBall'].includes(equipment) && getPoolExercise(id) !== undefined);

export function suggestLoad(
  setLogs: SetLog[],
  catalogId: string | undefined,
  prescription: Prescription,
  { todayKey, maxLoads = {}, loadFactor = 1 }: { todayKey: string; maxLoads?: MaxLoads; loadFactor?: number }
): LoadSuggestion {
  const { repMin, repMax, rir } = prescription;
  const unknown: LoadSuggestion = { kind: 'unknown', repMin, repMax };
  const exercise = getCatalogExercise(catalogId);
  if (!exercise) return unknown;

  const recent = workingSets(setLogs)
    .filter((log) => log.catalogId === catalogId && log.reps > 0)
    .map((log) => ({ log, dateKey: getLocalDateKey(new Date(log.date)) }))
    .filter(({ dateKey }) => dateKey <= todayKey && daysBetween(dateKey, todayKey) <= HISTORY_DAYS);
  const days = [...new Set(recent.map(({ dateKey }) => dateKey))].sort().slice(-RECENT_SESSIONS);
  const logs = recent.filter(({ dateKey }) => days.includes(dateKey)).map(({ log }) => log);
  const isBack = days.length > 0 && daysBetween(days[days.length - 1], todayKey) > BREAK_DAYS;
  const factor = loadFactor * (isBack ? AFTER_BREAK_FACTOR : 1);

  if (isUnloaded(exercise.id, exercise.equipment)) {
    const own = logs.filter((log) => log.bodyweight || log.weightKg <= 0);
    if (own.length === 0) return { kind: 'bodyweight', repMin, repMax };
    // Au poids du corps, on ne peut ajuster que les répétitions.
    const best = Math.max(...own.map(repsToFailure));
    const top = Math.min(MAX_REPS, Math.max(1, Math.floor(best * factor) - rir + (factor < 1 ? 0 : 1)));
    return { kind: 'bodyweight', repMin: Math.max(1, top - (repMax - repMin)), repMax: top };
  }

  const allLoaded = logs.filter((log) => !log.bodyweight && log.weightKg > 0);
  const reliable = allLoaded.filter((log) => log.reps <= MAX_RELIABLE_REPS);
  // Avec un matériel léger, il n'y a parfois que des séries longues : mieux vaut s'en servir que tout oublier.
  const loaded = reliable.length > 0 ? reliable : allLoaded;
  if (loaded.length === 0) return unknown;

  const oneRepMax = Math.max(...loaded.map((log) => log.weightKg * (1 + repsToFailure(log) / 30)));
  const heaviest = Math.max(...loaded.map((log) => log.weightKg));
  const middle = Math.ceil((repMin + repMax) / 2);
  const ideal = (oneRepMax * factor) / (1 + (middle + rir) / 30);
  const step = stepFor(exercise.equipment, ideal);
  // Jamais plus d'un palier au-dessus de ce qui a déjà été soulevé récemment.
  const weight = Math.min(roundDown(ideal, step), heaviest + step);

  const gear = LOADED_GEAR[exercise.equipment];
  const limit = gear && maxLoads[gear];
  if (limit === undefined || weight <= limit) {
    return weight > 0 ? { kind: 'weight', weightKg: weight, repMin, repMax, isCapped: false } : unknown;
  }
  // Matériel trop léger : on garde l'effort visé en faisant plus de répétitions.
  const possible = Math.floor(30 * ((oneRepMax * factor) / limit - 1)) - rir;
  const top = Math.min(MAX_REPS, Math.max(repMax, possible));
  return { kind: 'weight', weightKg: limit, repMin: Math.max(repMin, top - (repMax - repMin)), repMax: top, isCapped: true };
}
