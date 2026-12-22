import { useMemo } from 'react';
import { useProgramStore } from '../store/programStore';
import { buildWorkoutHistory, workingSets } from '../utils/workoutHistory';

/** Historique des séances effectuées, recalculé uniquement quand les séries changent. */
export function useWorkoutHistory() {
  const setLogs = useProgramStore((state) => state.setLogs);
  return useMemo(() => buildWorkoutHistory(setLogs), [setLogs]);
}

/** Même historique sans les échauffements : pour les records et les statistiques. */
export function useWorkingHistory() {
  const setLogs = useProgramStore((state) => state.setLogs);
  return useMemo(() => buildWorkoutHistory(workingSets(setLogs)), [setLogs]);
}
