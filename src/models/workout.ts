export type SetIntensity = 'faible' | 'modere' | 'intense';

/**
 * Une série réellement effectuée.
 *
 * Les séries sont stockées à part des programmes : un programme, une séance ou un
 * exercice n'est qu'un modèle. Supprimer un modèle ne supprime donc pas l'historique.
 */
export interface SetLog {
  id: string;
  programId: string;
  seanceId: string;
  exerciseId: string;
  // Noms recopiés à l'enregistrement : l'historique reste lisible même si le modèle
  // est supprimé. Ils sont mis à jour quand on renomme le modèle.
  programName: string;
  seanceName: string;
  exerciseName: string;
  /** Exercice du catalogue ; absent pour un exercice personnalisé non rattaché. */
  catalogId?: string;
  reps: number;
  weightKg: number;
  date: string; // ISO date string, date d'exécution de la série
  intensity?: SetIntensity;
  // true quand la charge est le poids de corps (pdc) : weightKg = charge ajoutée éventuelle
  bodyweight?: boolean;
  /** Répétitions encore possibles en fin de série (0 = échec, 5 = 5 ou plus). Facultatif. */
  rir?: number;
  /** Série d'échauffement : exclue des statistiques. Absent = série de travail. */
  isWarmup?: boolean;
}

/** Champs saisis par l'utilisateur ; le reste est complété par le store. */
type SetLogInput = Pick<
  SetLog,
  'id' | 'reps' | 'weightKg' | 'date' | 'intensity' | 'bodyweight' | 'rir' | 'isWarmup'
>;

export type NewSetLog = SetLogInput;

export type SetLogChanges = Partial<Omit<SetLogInput, 'id'>>;

export interface ExerciseDefinition {
  name: string;
  subtitle?: string;
  imageUri?: string;
  notes?: string;
}

/** Ce qui est prévu pour un exercice (créé par le coach). */
export interface Prescription {
  sets: number;
  repMin: number;
  repMax: number;
  /** Répétitions en réserve visées. */
  rir: number;
  restSeconds: number;
}

/** Ajustement appliqué à toutes les séances d'une semaine de programme. */
export interface PlanWeek {
  rirDelta: number;
  setFactor: number;
  loadFactor: number;
  /** Semaine volontairement plus légère. */
  isDeload?: boolean;
}

export interface ProgramPlan {
  startDateKey: string; // YYYY-MM-DD
  weeks: PlanWeek[];
}

export interface Exercise extends ExerciseDefinition {
  id: string;
  /** Exercice du catalogue ; absent pour un exercice personnalisé non rattaché. */
  catalogId?: string;
  /** Absent pour un exercice ajouté à la main. */
  prescription?: Prescription;
}

export interface Seance {
  id: string;
  name: string;
  subtitle?: string;
  imageUri?: string;
  date: string; // ISO date string
  exercises: Exercise[];
  durationMinutes?: number;
  // Notes libres (200 caractères max) par date de séance, clé = YYYY-MM-DD
  notesByDate?: Record<string, string>;
}

export interface Program {
  id: string;
  name: string;
  subtitle?: string;
  imageUri?: string;
  seances: Seance[];
  /** Progression semaine par semaine d'un programme créé par le coach. */
  plan?: ProgramPlan;
}

// --- Vue « historique » : calculée à partir des SetLog (voir utils/workoutHistory.ts) ---

export interface CompletedSet {
  id: string;
  reps: number;
  weightKg: number;
  performedAt: string; // ISO date string
  intensity?: SetIntensity;
  bodyweight?: boolean;
  rir?: number;
  isWarmup?: boolean;
}

export interface CompletedExercise {
  id: string;
  exerciseId: string;
  name: string;
  sets: CompletedSet[];
}

/** Une séance effectuée = toutes les séries d'une même séance (modèle) sur une même journée. */
export interface CompletedSeance {
  id: string;
  programId: string;
  seanceId: string;
  programName: string;
  seanceName: string;
  dateKey: string; // YYYY-MM-DD (heure locale)
  startedAt: string; // ISO date string (première série)
  endedAt: string; // ISO date string (dernière série)
  durationMinutes: number;
  exercises: CompletedExercise[];
  /** Totaux des séries de travail (échauffements exclus). */
  totalReps: number;
  totalVolumeKg: number;
}

/**
 * Format enregistré dans AsyncStorage.
 * v2 : séries séparées des programmes. v3 : lien `catalogId` vers le catalogue d'exercices.
 */
export interface WorkoutStorageSchema {
  schemaVersion: 3;
  programs: Program[];
  setLogs: SetLog[];
}
