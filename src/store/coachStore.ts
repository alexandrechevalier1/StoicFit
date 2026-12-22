import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { BodyArea, Gear } from '../domain/coach/constraints';
import type { MaxLoads } from '../domain/coach/loads';
import type { MuscleGroup } from '../domain/muscleGroups';

const STORAGE_KEY = '@stoicfit/coach';

/** Réponses au questionnaire. Le niveau et l'objectif sont dans `trainingSettingsStore`, partagés avec les statistiques. */
export interface CoachAnswers {
  gear: Gear[];
  maxLoads: MaxLoads;
  minutes: number;
  daysPerWeek: number;
  priorityGroups: MuscleGroup[];
  discomforts: BodyArea[];
  /** Identifiants du catalogue à ne jamais proposer. */
  avoidedIds: string[];
}

export const DEFAULT_ANSWERS: CoachAnswers = {
  gear: [],
  maxLoads: {},
  minutes: 60,
  daysPerWeek: 3,
  priorityGroups: [],
  discomforts: [],
  avoidedIds: [],
};

interface CoachStore {
  /** `null` tant que le questionnaire n'a pas été rempli. */
  answers: CoachAnswers | null;
  setAnswers: (answers: CoachAnswers) => void;
  avoidExercise: (catalogId: string) => void;
}

export const useCoachStore = create<CoachStore>()(
  persist(
    (set) => ({
      answers: null,
      setAnswers: (answers) => set({ answers }),
      avoidExercise: (catalogId) =>
        set(({ answers }) =>
          answers && !answers.avoidedIds.includes(catalogId)
            ? { answers: { ...answers, avoidedIds: [...answers.avoidedIds, catalogId] } }
            : {}
        ),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ answers }) => ({ answers }),
    }
  )
);
