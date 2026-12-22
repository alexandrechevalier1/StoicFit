import type { Equipment, ExerciseLevel, Muscle } from '../../models';

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Pectoraux',
  lats: 'Grand dorsal',
  middleBack: 'Milieu du dos',
  lowerBack: 'Lombaires',
  traps: 'Trapèzes',
  shoulders: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Avant-bras',
  abdominals: 'Abdominaux',
  quadriceps: 'Quadriceps',
  hamstrings: 'Ischio-jambiers',
  glutes: 'Fessiers',
  adductors: 'Adducteurs',
  abductors: 'Abducteurs',
  calves: 'Mollets',
  neck: 'Cou',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  bodyweight: 'Poids du corps',
  dumbbell: 'Haltères',
  barbell: 'Barre',
  ezBar: 'Barre EZ',
  machine: 'Machine',
  cable: 'Poulie',
  band: 'Élastique',
  kettlebell: 'Kettlebell',
  medicineBall: 'Médecine-ball',
  swissBall: 'Ballon de gym',
  other: 'Autre matériel',
};

export const LEVEL_LABELS: Record<ExerciseLevel, string> = {
  beginner: 'Débutant',
  intermediate: 'Intermédiaire',
  expert: 'Avancé',
};

// Ordre d'affichage des filtres = ordre des libellés ci-dessus.
export const MUSCLES = Object.keys(MUSCLE_LABELS) as Muscle[];
export const EQUIPMENTS = Object.keys(EQUIPMENT_LABELS) as Equipment[];
export const LEVELS = Object.keys(LEVEL_LABELS) as ExerciseLevel[];
