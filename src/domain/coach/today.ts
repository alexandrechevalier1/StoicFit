import type { Exercise, Prescription, Program, SetLog } from '../../models';
import { getSetLogDateKey } from '../../utils/workoutHistory';
import { suggestLoad, type LoadSuggestion, type MaxLoads } from './loads';
import { applyWeek, getCurrentWeek } from './progression';

export interface TodayPlan {
  prescription: Prescription;
  suggestion: LoadSuggestion;
}

/** Ce qui est prévu aujourd'hui pour un exercice : semaine du programme et historique pris en compte. */
export function getTodayPlan(
  program: Program | undefined,
  exercise: Exercise | undefined,
  setLogs: SetLog[],
  todayKey: string,
  maxLoads: MaxLoads = {}
): TodayPlan | undefined {
  if (!exercise?.prescription) return undefined;
  const week = getCurrentWeek(program?.plan, todayKey)?.week;
  const prescription = applyWeek(exercise.prescription, week);
  // Les séries du jour sont ignorées : la consigne ne doit pas bouger en cours de séance.
  const past = setLogs.filter((log) => getSetLogDateKey(log) !== todayKey);
  const suggestion = suggestLoad(past, exercise.catalogId, prescription, { todayKey, maxLoads, loadFactor: week?.loadFactor });
  return { prescription: { ...prescription, repMin: suggestion.repMin, repMax: suggestion.repMax }, suggestion };
}
