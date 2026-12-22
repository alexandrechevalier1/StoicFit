import type { Prescription } from '../../models';
import type { BodyArea, Gear } from './constraints';
import { getPoolExercise, SLOTS, type PoolExercise, type Slot } from './pool';

export interface PlannedExercise {
  catalogId: string;
  slot: Slot;
  prescription: Prescription;
  /** Ordre de choix : le plus élevé est retiré en premier quand il faut raccourcir. */
  rank: number;
}

export interface SessionPlan {
  name: string;
  exercises: PlannedExercise[];
  /** Temps demandé, jamais dépassé par la durée estimée. */
  maxMinutes: number;
}

export interface PlanConstraints {
  gear: Gear[];
  discomforts: BodyArea[];
  avoidedIds: string[];
}

const SECONDS_PER_REP = 4;
const SETUP_SECONDS = 60;
const SHORT_SESSION_MINUTES = 30;
/** Séries d'approche avant les deux premiers gros mouvements. */
const RAMP_UP_SECONDS = 90;
const MIN_SETS = 2;

export const isShortSession = (minutes: number) => minutes <= SHORT_SESSION_MINUTES;

/** Durée estimée : échauffement, installation, séries et repos compris. */
export function estimateMinutes({ exercises, maxMinutes }: Pick<SessionPlan, 'exercises' | 'maxMinutes'>): number {
  if (exercises.length === 0) return 0;
  const warmup = isShortSession(maxMinutes) ? 180 : 300;
  const compounds = exercises.filter((item) => SLOTS[item.slot].kind === 'compound').length;
  const work = exercises.reduce((sum, { catalogId, prescription: { sets, repMin, repMax, restSeconds } }) => {
    const sides = getPoolExercise(catalogId)?.unilateral ? 2 : 1;
    const setSeconds = ((repMin + repMax) / 2) * SECONDS_PER_REP * sides;
    return sum + SETUP_SECONDS + sets * (setSeconds + restSeconds);
  }, 0);
  return Math.ceil((warmup + Math.min(2, compounds) * RAMP_UP_SECONDS + work) / 60);
}

export const isAllowed = (item: PoolExercise, { gear, discomforts, avoidedIds }: PlanConstraints) =>
  item.gear.every((needed) => gear.includes(needed)) &&
  !discomforts.some((area) => item.stress.has(area)) &&
  !avoidedIds.includes(item.id);

/** Retire des séries, puis des exercices, en commençant par les moins prioritaires. */
export function shortenSession(session: SessionPlan, minutes: number): SessionPlan {
  let exercises = session.exercises;
  const fits = () => estimateMinutes({ exercises, maxMinutes: minutes }) <= minutes;
  const last = (items: PlannedExercise[]) => items.reduce((worst, item) => (item.rank > worst.rank ? item : worst));

  while (exercises.length > 0 && !fits()) {
    const reducible = exercises.filter((item) => item.prescription.sets > MIN_SETS);
    if (reducible.length > 0) {
      const target = last(reducible);
      exercises = exercises.map((item) =>
        item === target ? { ...item, prescription: { ...item.prescription, sets: item.prescription.sets - 1 } } : item
      );
    } else if (exercises.length > 1) {
      const target = last(exercises);
      exercises = exercises.filter((item) => item !== target);
    } else break;
  }
  return { ...session, exercises, maxMinutes: minutes };
}

const inRange = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

/**
 * Contrôle complet d'une séance, quelle que soit son origine (moteur local ou, plus tard, Claude).
 * Une liste vide signifie que la séance peut être affichée.
 */
export function validateSession(session: SessionPlan, constraints: PlanConstraints): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  if (session.exercises.length === 0) issues.push('séance vide');

  for (const { catalogId, prescription: p } of session.exercises) {
    const item = getPoolExercise(catalogId);
    if (!item) {
      issues.push(`${catalogId} : exercice inconnu`);
      continue;
    }
    if (seen.has(catalogId)) issues.push(`${catalogId} : en double`);
    seen.add(catalogId);
    if (!isAllowed(item, constraints)) issues.push(`${catalogId} : matériel absent, zone gênée ou exercice à éviter`);
    if (
      !inRange(p.sets, 1, 6) || !inRange(p.repMin, 1, 30) || !inRange(p.repMax, p.repMin, 30) ||
      !inRange(p.rir, 0, 5) || !inRange(p.restSeconds, 30, 300)
    ) {
      issues.push(`${catalogId} : prescription hors limites`);
    }
  }
  if (estimateMinutes(session) > session.maxMinutes) issues.push('durée dépassée');
  return issues;
}
