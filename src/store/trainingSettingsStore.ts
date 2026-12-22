import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_SECONDARY_WEIGHT } from '../domain/muscleVolume';
import type { MuscleGroup } from '../domain/muscleGroups';
import type { TrainingObjective, VolumeTarget, VolumeTargets } from '../domain/volumeTargets';
import type { ExerciseLevel } from '../models';

const STORAGE_KEY = '@stoicfit/training-settings';

interface TrainingSettings {
  /** `null` tant que l'utilisateur n'a pas choisi : les cibles par défaut sont alors signalées. */
  level: ExerciseLevel | null;
  objective: TrainingObjective | null;
  /** Part d'une série comptée pour un muscle secondaire (0 à 1). */
  secondaryWeight: number;
  /** Seulement les cibles modifiées à la main. */
  targetOverrides: Partial<VolumeTargets>;
}

interface TrainingSettingsStore extends TrainingSettings {
  setLevel: (level: ExerciseLevel) => void;
  setObjective: (objective: TrainingObjective) => void;
  setSecondaryWeight: (weight: number) => void;
  setTarget: (group: MuscleGroup, target: VolumeTarget) => void;
  resetTargets: () => void;
}

export const DEFAULT_LEVEL: ExerciseLevel = 'intermediate';
export const DEFAULT_OBJECTIVE: TrainingObjective = 'muscle';

export const useTrainingSettingsStore = create<TrainingSettingsStore>()(
  persist(
    (set) => ({
      level: null,
      objective: null,
      secondaryWeight: DEFAULT_SECONDARY_WEIGHT,
      targetOverrides: {},
      setLevel: (level) => set({ level }),
      setObjective: (objective) => set({ objective }),
      setSecondaryWeight: (secondaryWeight) => set({ secondaryWeight }),
      setTarget: (group, target) =>
        set((state) => ({ targetOverrides: { ...state.targetOverrides, [group]: target } })),
      resetTargets: () => set({ targetOverrides: {} }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ level, objective, secondaryWeight, targetOverrides }): TrainingSettings => ({
        level,
        objective,
        secondaryWeight,
        targetOverrides,
      }),
    }
  )
);
