import type { Slug } from 'react-native-body-highlighter';
import type { CatalogExercise, Muscle } from '../models';

/**
 * Zones du schéma pour chaque muscle. Le schéma n'a ni grand dorsal ni abducteurs :
 * on colore la zone la plus proche (haut du dos, fessiers).
 */
export const MUSCLE_SLUGS: Record<Muscle, Slug[]> = {
  abdominals: ['abs', 'obliques'],
  abductors: ['gluteal'],
  adductors: ['adductors'],
  biceps: ['biceps'],
  calves: ['calves'],
  chest: ['chest'],
  forearms: ['forearm'],
  glutes: ['gluteal'],
  hamstrings: ['hamstring'],
  lats: ['upper-back'],
  lowerBack: ['lower-back'],
  middleBack: ['upper-back'],
  neck: ['neck'],
  quadriceps: ['quadriceps'],
  shoulders: ['deltoids'],
  traps: ['trapezius'],
  triceps: ['triceps'],
};

/** Zones à colorer pour un exercice : 2 = muscle principal, 1 = secondaire. */
export function getExerciseBodyParts(
  exercise: Pick<CatalogExercise, 'primary' | 'secondary'>
): { slug: Slug; intensity: 1 | 2 }[] {
  const parts = new Map<Slug, 1 | 2>();
  exercise.secondary.forEach((m) => MUSCLE_SLUGS[m].forEach((slug) => parts.set(slug, 1)));
  exercise.primary.forEach((m) => MUSCLE_SLUGS[m].forEach((slug) => parts.set(slug, 2)));
  return [...parts].map(([slug, intensity]) => ({ slug, intensity }));
}

/** Toutes les zones du schéma, pour donner une couleur de fond à celles qui ne travaillent pas. */
export const BODY_SLUGS: Slug[] = [
  'abs', 'adductors', 'ankles', 'biceps', 'calves', 'chest', 'deltoids', 'feet', 'forearm', 'gluteal', 'hair',
  'hamstring', 'hands', 'head', 'knees', 'lower-back', 'neck', 'obliques', 'quadriceps', 'tibialis', 'trapezius',
  'triceps', 'upper-back',
];
