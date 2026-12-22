/** Muscles suivis par l'app (ceux de la base d'exercices). */
export type Muscle =
  | 'abdominals'
  | 'abductors'
  | 'adductors'
  | 'biceps'
  | 'calves'
  | 'chest'
  | 'forearms'
  | 'glutes'
  | 'hamstrings'
  | 'lats'
  | 'lowerBack'
  | 'middleBack'
  | 'neck'
  | 'quadriceps'
  | 'shoulders'
  | 'traps'
  | 'triceps';

export type Equipment =
  | 'bodyweight'
  | 'dumbbell'
  | 'barbell'
  | 'ezBar'
  | 'machine'
  | 'cable'
  | 'band'
  | 'kettlebell'
  | 'medicineBall'
  | 'swissBall'
  | 'other';

export type ExerciseLevel = 'beginner' | 'intermediate' | 'expert';

/** Famille de mouvement : sert aux erreurs fréquentes et aux exercices équivalents. */
export type MovementFamily =
  | 'SQ' | 'LU' | 'HI' | 'HT' | 'LP' | 'LE' | 'LC' | 'CA' | 'AD'
  | 'HP' | 'PS' | 'DI' | 'FL' | 'VP' | 'LR' | 'RD' | 'RO'
  | 'PU' | 'RW' | 'PO' | 'SH' | 'BI' | 'TR' | 'WR' | 'NE'
  | 'CR' | 'LG' | 'PL' | 'TW' | 'BE'
  | 'OL' | 'JU' | 'TH' | 'CY' | 'SW' | 'CO' | 'FB';

export interface CatalogExercise {
  /** Identifiant stable : c'est lui qui est enregistré dans les séances et l'historique. */
  id: string;
  name: string;
  nameEn: string;
  family: MovementFamily;
  level: ExerciseLevel;
  equipment: Equipment;
  category: string;
  mechanic: 'compound' | 'isolation' | null;
  primary: Muscle[];
  secondary: Muscle[];
  steps: string[];
}
