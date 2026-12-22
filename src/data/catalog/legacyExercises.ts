/**
 * Les 67 exercices de l'ancienne liste → identifiant du nouveau catalogue.
 * Sert à rattacher l'historique existant, puis à mettre en avant les exercices courants.
 * Quand l'ancien nom ne précisait pas la variante (ex. « Fentes marchées »), on prend la plus courante.
 */
export const LEGACY_EXERCISE_IDS: Record<string, string> = {
  // Pectoraux
  'Développé couché barre': 'Barbell_Bench_Press_-_Medium_Grip',
  'Développé couché haltères': 'Dumbbell_Bench_Press',
  'Développé incliné barre': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'Développé incliné haltères': 'Incline_Dumbbell_Press',
  'Développé décliné': 'Decline_Barbell_Bench_Press',
  'Écarté couché haltères': 'Dumbbell_Flyes',
  'Écarté poulie vis-à-vis (Cable crossover)': 'Cable_Crossover',
  'Pec deck (Butterfly)': 'Butterfly',
  Pompes: 'Pushups',
  'Dips (pectoraux)': 'Dips_-_Chest_Version',
  // Dos
  'Tractions pronation': 'Pullups',
  'Tractions supination': 'Chin-Up',
  'Tirage vertical (Lat pulldown)': 'Wide-Grip_Lat_Pulldown',
  'Tirage horizontal poulie basse': 'Seated_Cable_Rows',
  'Rowing barre': 'Bent_Over_Barbell_Row',
  'Rowing haltère unilatéral': 'One-Arm_Dumbbell_Row',
  'Rowing T-bar': 'T-Bar_Row_with_Handle',
  'Soulevé de terre': 'Barbell_Deadlift',
  'Soulevé de terre roumain': 'Romanian_Deadlift',
  'Pull-over': 'Straight-Arm_Dumbbell_Pullover',
  'Hyperextensions lombaires': 'Hyperextensions_Back_Extensions',
  'Face pull': 'Face_Pull',
  // Épaules
  'Développé militaire barre': 'Standing_Military_Press',
  'Développé militaire haltères': 'Seated_Dumbbell_Press',
  'Élévations latérales': 'Side_Lateral_Raise',
  'Élévations frontales': 'Front_Two-Dumbbell_Raise',
  'Oiseau (élévations arrière)': 'Seated_Bent-Over_Rear_Delt_Raise',
  'Rowing menton (Upright row)': 'Upright_Barbell_Row',
  'Arnold press': 'Arnold_Dumbbell_Press',
  'Shrugs (haussements d’épaules)': 'Dumbbell_Shrug',
  // Biceps
  'Curl barre': 'Barbell_Curl',
  'Curl haltères': 'Dumbbell_Bicep_Curl',
  'Curl marteau': 'Hammer_Curls',
  'Curl pupitre (Scott)': 'Preacher_Curl',
  'Curl concentré': 'Concentration_Curls',
  'Curl poulie basse': 'Standing_Biceps_Cable_Curl',
  // Triceps
  'Extension triceps poulie haute': 'Triceps_Pushdown',
  'Extension triceps nuque haltère': 'Seated_Triceps_Press',
  'Barre au front (Skull crusher)': 'Lying_Triceps_Press',
  'Dips (triceps)': 'Dips_-_Triceps_Version',
  'Développé couché prise serrée': 'Close-Grip_Barbell_Bench_Press',
  'Kickback triceps': 'Tricep_Dumbbell_Kickback',
  // Jambes
  'Squat barre': 'Barbell_Squat',
  'Squat avant (Front squat)': 'Front_Barbell_Squat',
  'Presse à cuisses': 'Leg_Press',
  'Fentes avant': 'Dumbbell_Lunges',
  'Fentes marchées': 'Bodyweight_Walking_Lunge',
  'Leg extension': 'Leg_Extensions',
  'Leg curl (ischio-jambiers)': 'Lying_Leg_Curls',
  'Soulevé de terre jambes tendues': 'Stiff-Legged_Barbell_Deadlift',
  'Hip thrust': 'Barbell_Hip_Thrust',
  'Mollets debout (Standing calf raise)': 'Standing_Calf_Raises',
  'Mollets assis (Seated calf raise)': 'Seated_Calf_Raise',
  'Squat bulgare': 'Split_Squat_with_Dumbbells',
  // Abdominaux
  Crunch: 'Crunches',
  'Relevé de jambes': 'Hanging_Leg_Raise',
  'Gainage (Planche)': 'Plank',
  'Gainage latéral': 'Side_Bridge',
  'Russian twist': 'Russian_Twist',
  'Crunch poulie haute': 'Cable_Crunch',
  'Ab wheel (roulette abdominale)': 'Ab_Roller',
  // Cardio
  'Course à pied': 'Running_Outdoor',
  'Vélo elliptique': 'Elliptical_Trainer',
  Rameur: 'Rowing_Stationary',
  'Corde à sauter': 'Rope_Jumping',
  'Vélo stationnaire': 'Bicycling_Stationary',
  Burpees: 'Burpees',
};

/** Exercices courants, mis en avant dans les listes et les suggestions. */
export const COMMON_EXERCISE_IDS: ReadonlySet<string> = new Set(Object.values(LEGACY_EXERCISE_IDS));
