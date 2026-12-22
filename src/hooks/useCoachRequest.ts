import { useMemo } from 'react';
import type { CoachRequest } from '../domain/coach/generator';
import { prepareSets } from '../domain/muscleVolume';
import { resolveTargets } from '../domain/volumeTargets';
import { DEFAULT_ANSWERS, useCoachStore } from '../store/coachStore';
import { useFavoritesStore } from '../store/favoritesStore';
import { useProgramStore } from '../store/programStore';
import { DEFAULT_LEVEL, DEFAULT_OBJECTIVE, useTrainingSettingsStore } from '../store/trainingSettingsStore';
import { getLocalDateKey } from '../utils/nutritionDate';

/** Rassemble questionnaire, réglages et historique pour le moteur du coach. */
export function useCoachRequest(minutes: number, seed: number): CoachRequest {
  const answers = useCoachStore((state) => state.answers) ?? DEFAULT_ANSWERS;
  const setLogs = useProgramStore((state) => state.setLogs);
  const favoriteIds = useFavoritesStore((state) => state.favoriteIds);
  const { level, objective, secondaryWeight, targetOverrides } = useTrainingSettingsStore();
  const todayKey = getLocalDateKey();
  const prepared = useMemo(() => prepareSets(setLogs, todayKey), [setLogs, todayKey]);

  return useMemo(
    () => ({
      ...answers,
      minutes,
      seed,
      level: level ?? DEFAULT_LEVEL,
      objective: objective ?? DEFAULT_OBJECTIVE,
      targets: resolveTargets(level ?? DEFAULT_LEVEL, objective ?? DEFAULT_OBJECTIVE, targetOverrides),
      secondaryWeight,
      favoriteIds,
      setLogs,
      prepared,
      todayKey,
    }),
    [answers, minutes, seed, level, objective, targetOverrides, secondaryWeight, favoriteIds, setLogs, prepared, todayKey]
  );
}
