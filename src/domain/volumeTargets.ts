import type { ExerciseLevel } from '../models';
import { MUSCLE_GROUP_IDS, MUSCLE_GROUPS, type MuscleGroup } from './muscleGroups';

export type TrainingObjective = 'muscle' | 'strength' | 'maintenance';

export const OBJECTIVE_LABELS: Record<TrainingObjective, string> = {
  muscle: 'Prise de muscle',
  strength: 'Force',
  maintenance: 'Entretien',
};

/** Séries de travail par semaine. */
export interface VolumeTarget {
  min: number;
  max: number;
}

/** « 10 à 20 », ou « 20 maximum » pour un muscle sans minimum. */
export const formatTarget = ({ min, max }: VolumeTarget) => (min > 0 ? `${min} à ${max}` : `${max} maximum`);

export type VolumeTargets = Record<MuscleGroup, VolumeTarget>;

export const MAX_TARGET_SETS = 40;

/**
 * Repères de départ pour un grand groupe musculaire. Ce sont des ordres de grandeur courants en
 * musculation, pas des seuils exacts : la réponse varie d'une personne à l'autre, d'où la
 * possibilité de les modifier muscle par muscle.
 */
const BASE_TARGETS: Record<TrainingObjective, Record<ExerciseLevel, VolumeTarget>> = {
  muscle: {
    beginner: { min: 6, max: 12 },
    intermediate: { min: 10, max: 20 },
    expert: { min: 12, max: 24 },
  },
  strength: {
    beginner: { min: 5, max: 10 },
    intermediate: { min: 7, max: 15 },
    expert: { min: 9, max: 18 },
  },
  maintenance: {
    beginner: { min: 3, max: 10 },
    intermediate: { min: 4, max: 12 },
    expert: { min: 6, max: 15 },
  },
};

const SMALL_GROUP_FACTOR = 0.7;

export function getDefaultTarget(group: MuscleGroup, level: ExerciseLevel, objective: TrainingObjective): VolumeTarget {
  const base = BASE_TARGETS[objective][level];
  switch (MUSCLE_GROUPS[group].role) {
    case 'large':
      return base;
    case 'small':
      return { min: Math.round(base.min * SMALL_GROUP_FACTOR), max: base.max };
    case 'accessory':
      return { min: 0, max: base.max };
  }
}

/** Cibles par défaut, remplacées par celles que l'utilisateur a modifiées. */
export function resolveTargets(
  level: ExerciseLevel,
  objective: TrainingObjective,
  overrides: Partial<VolumeTargets> = {}
): VolumeTargets {
  return Object.fromEntries(
    MUSCLE_GROUP_IDS.map((group) => [group, overrides[group] ?? getDefaultTarget(group, level, objective)])
  ) as VolumeTargets;
}

/** Garde 0 ≤ min < max ≤ limite, en déplaçant l'autre borne si besoin. */
export function adjustTarget(target: VolumeTarget, bound: 'min' | 'max', value: number): VolumeTarget {
  if (bound === 'min') {
    const min = Math.min(Math.max(0, value), MAX_TARGET_SETS - 1);
    return { min, max: Math.max(target.max, min + 1) };
  }
  const max = Math.min(Math.max(1, value), MAX_TARGET_SETS);
  return { min: Math.min(target.min, max - 1), max };
}

/** none : muscle sans minimum et sans série, donc rien à signaler. */
export type VolumeStatus = 'low' | 'onTarget' | 'high' | 'none';

export const STATUS_LABELS: Record<VolumeStatus, string> = {
  low: 'Sous-travaillé',
  onTarget: 'Dans la cible',
  high: 'Élevé',
  none: 'Pas de minimum',
};

export function getVolumeStatus(weeklySets: number, target: VolumeTarget): VolumeStatus {
  // Même arrondi qu'à l'écran : « 10 » affiché ne doit pas être jugé sous une cible de 10.
  const sets = Math.round(weeklySets * 10) / 10;
  if (sets <= 0 && target.min <= 0) return 'none';
  if (sets < target.min) return 'low';
  return sets > target.max ? 'high' : 'onTarget';
}
