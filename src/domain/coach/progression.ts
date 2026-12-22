import type { ExerciseLevel, PlanWeek, Prescription, ProgramPlan } from '../../models';
import { daysBetween } from '../muscleVolume';

export const PROGRAM_WEEKS = [4, 6, 8];

const NEUTRAL_WEEK: PlanWeek = { rirDelta: 0, setFactor: 1, loadFactor: 1 };
const DELOAD_WEEK: PlanWeek = { rirDelta: 2, setFactor: 0.6, loadFactor: 0.9, isDeload: true };

/**
 * L'effort monte par blocs (une rep de marge en plus la première semaine), puis une semaine plus
 * légère. Un débutant récupère de charges encore modestes : un seul allègement, à la fin.
 */
export function buildWeeks(count: number, level: ExerciseLevel): PlanWeek[] {
  const blockLength = level === 'beginner' ? count : 4;
  return Array.from({ length: count }, (_, index) => {
    const position = index % blockLength;
    if (position === blockLength - 1) return DELOAD_WEEK;
    return position === 0 ? { ...NEUTRAL_WEEK, rirDelta: 1 } : NEUTRAL_WEEK;
  });
}

export interface CurrentWeek {
  /** À partir de 1. */
  number: number;
  total: number;
  week: PlanWeek;
  isFinished: boolean;
}

/** Semaine en cours ; après la fin, le programme reste utilisable avec ses réglages de base. */
export function getCurrentWeek(plan: ProgramPlan | undefined, todayKey: string): CurrentWeek | undefined {
  if (!plan || plan.weeks.length === 0) return undefined;
  const index = Math.max(0, Math.floor(daysBetween(plan.startDateKey, todayKey) / 7));
  const total = plan.weeks.length;
  if (index >= total) return { number: total, total, week: NEUTRAL_WEEK, isFinished: true };
  return { number: index + 1, total, week: plan.weeks[index], isFinished: false };
}

export function applyWeek(prescription: Prescription, week: PlanWeek | undefined): Prescription {
  if (!week) return prescription;
  return {
    ...prescription,
    sets: Math.max(1, Math.round(prescription.sets * week.setFactor)),
    rir: Math.min(5, Math.max(0, prescription.rir + week.rirDelta)),
  };
}
