import type { Slug } from 'react-native-body-highlighter';
import type { CatalogExercise, Muscle } from '../models';
import { MUSCLE_SLUGS } from './bodyMap';

/**
 * Groupes suivis dans les statistiques. Le grand dorsal et le milieu du dos, comme les fessiers
 * et les abducteurs, partagent une même zone du schéma : ils sont réunis pour qu'une couleur
 * corresponde toujours à un seul chiffre.
 */
export const MUSCLE_GROUPS = {
  chest: { label: 'Pectoraux', muscles: ['chest'], role: 'large', half: 'upper' },
  back: { label: 'Dos', muscles: ['lats', 'middleBack'], role: 'large', half: 'upper' },
  shoulders: { label: 'Épaules', muscles: ['shoulders'], role: 'large', half: 'upper' },
  biceps: { label: 'Biceps', muscles: ['biceps'], role: 'small', half: 'upper' },
  triceps: { label: 'Triceps', muscles: ['triceps'], role: 'small', half: 'upper' },
  quadriceps: { label: 'Quadriceps', muscles: ['quadriceps'], role: 'large', half: 'lower' },
  hamstrings: { label: 'Ischio-jambiers', muscles: ['hamstrings'], role: 'large', half: 'lower' },
  glutes: { label: 'Fessiers', muscles: ['glutes', 'abductors'], role: 'large', half: 'lower' },
  calves: { label: 'Mollets', muscles: ['calves'], role: 'small', half: 'lower' },
  abdominals: { label: 'Abdominaux', muscles: ['abdominals'], role: 'small', half: null },
  lowerBack: { label: 'Lombaires', muscles: ['lowerBack'], role: 'accessory', half: null },
  traps: { label: 'Trapèzes', muscles: ['traps'], role: 'accessory', half: 'upper' },
  forearms: { label: 'Avant-bras', muscles: ['forearms'], role: 'accessory', half: 'upper' },
  adductors: { label: 'Adducteurs', muscles: ['adductors'], role: 'accessory', half: 'lower' },
  neck: { label: 'Cou', muscles: ['neck'], role: 'accessory', half: null },
} as const satisfies Record<
  string,
  {
    label: string;
    muscles: readonly Muscle[];
    /** accessory : déjà travaillé indirectement, donc pas de minimum par défaut. */
    role: 'large' | 'small' | 'accessory';
    half: 'upper' | 'lower' | null;
  }
>;

export type MuscleGroup = keyof typeof MUSCLE_GROUPS;

export const MUSCLE_GROUP_IDS = Object.keys(MUSCLE_GROUPS) as MuscleGroup[];

const GROUP_BY_MUSCLE = new Map<Muscle, MuscleGroup>(
  MUSCLE_GROUP_IDS.flatMap((group) => MUSCLE_GROUPS[group].muscles.map((muscle) => [muscle, group] as const))
);

const GROUP_BY_SLUG = new Map<Slug, MuscleGroup>(
  MUSCLE_GROUP_IDS.flatMap((group) =>
    MUSCLE_GROUPS[group].muscles.flatMap((muscle) => MUSCLE_SLUGS[muscle].map((slug) => [slug, group] as const))
  )
);

/** Groupe correspondant à une zone du schéma ; `undefined` pour la tête, les mains, les genoux… */
export const getGroupForSlug = (slug: Slug | undefined) => (slug ? GROUP_BY_SLUG.get(slug) : undefined);

export type MuscleRole = 'primary' | 'secondary';

/** Rôle de chaque groupe dans un exercice. Le rôle principal l'emporte : un groupe ne compte qu'une fois. */
export function getExerciseGroups(exercise: Pick<CatalogExercise, 'primary' | 'secondary'>): Map<MuscleGroup, MuscleRole> {
  const roles = new Map<MuscleGroup, MuscleRole>();
  const add = (muscles: Muscle[], role: MuscleRole) =>
    muscles.forEach((muscle) => {
      const group = GROUP_BY_MUSCLE.get(muscle);
      if (group) roles.set(group, role);
    });
  add(exercise.secondary, 'secondary');
  add(exercise.primary, 'primary');
  return roles;
}
