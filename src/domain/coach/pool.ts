import { getCatalogExercise } from '../../data/catalog';
import type { CatalogExercise } from '../../models';
import { getExerciseGroups, type MuscleGroup, type MuscleRole } from '../muscleGroups';
import type { BodyArea, Gear } from './constraints';

/** Emplacements d'une séance : un type de mouvement, rempli par un seul exercice. */
export const SLOTS = {
  squat: { half: 'lower', kind: 'compound', stress: ['knee', 'hip', 'ankle'] },
  hinge: { half: 'lower', kind: 'compound', stress: ['lowerBack', 'hip'] },
  horizontalPush: { half: 'push', kind: 'compound', stress: ['shoulder', 'elbow'] },
  horizontalPull: { half: 'pull', kind: 'compound', stress: [] },
  verticalPush: { half: 'push', kind: 'compound', stress: ['shoulder', 'elbow', 'neck'] },
  verticalPull: { half: 'pull', kind: 'compound', stress: [] },
  inclinePush: { half: 'push', kind: 'compound', stress: ['shoulder', 'elbow'] },
  lunge: { half: 'lower', kind: 'compound', stress: ['knee', 'hip', 'ankle'] },
  glutes: { half: 'lower', kind: 'isolation', stress: ['hip'] },
  hamstringCurl: { half: 'lower', kind: 'isolation', stress: ['knee'] },
  legExtension: { half: 'lower', kind: 'isolation', stress: ['knee'] },
  chestIsolation: { half: 'push', kind: 'isolation', stress: ['shoulder'] },
  lateralRaise: { half: 'push', kind: 'isolation', stress: ['shoulder'] },
  rearDelt: { half: 'pull', kind: 'isolation', stress: [] },
  triceps: { half: 'push', kind: 'isolation', stress: ['elbow'] },
  biceps: { half: 'pull', kind: 'isolation', stress: ['elbow'] },
  calves: { half: 'lower', kind: 'isolation', stress: ['ankle'] },
  traps: { half: 'pull', kind: 'isolation', stress: ['neck'] },
  adductors: { half: 'lower', kind: 'isolation', stress: ['hip'] },
  lowerBack: { half: 'lower', kind: 'isolation', stress: ['lowerBack'] },
  forearms: { half: 'pull', kind: 'isolation', stress: ['wrist', 'elbow'] },
  core: { half: 'core', kind: 'isolation', stress: [] },
} as const satisfies Record<
  string,
  { half: 'push' | 'pull' | 'lower' | 'core'; kind: 'compound' | 'isolation'; stress: readonly BodyArea[] }
>;

export type Slot = keyof typeof SLOTS;
export const SLOT_IDS = Object.keys(SLOTS) as Slot[];

export interface PoolExercise {
  id: string;
  exercise: CatalogExercise;
  slot: Slot;
  /** Tout le matériel indispensable, support compris. */
  gear: Gear[];
  /** Zones sollicitées : l'exercice est écarté si l'une d'elles est gênée. */
  stress: ReadonlySet<BodyArea>;
  /** Un côté après l'autre : la série dure deux fois plus longtemps. */
  unilateral: boolean;
  /** Demande déjà de la force ou de la technique : pas proposé d'office à un débutant. */
  hard: boolean;
  groups: Map<MuscleGroup, MuscleRole>;
}

/*
 * Sélection volontairement courte : des exercices connus, faciles à charger et à comparer d'une
 * séance à l'autre. Les tenues au temps (planche…) n'y sont pas, car l'app enregistre des répétitions.
 * Format : identifiant | matériel | options (u = unilatéral, h = exigeant, +zone = zone sollicitée en plus).
 */
const POOL_SOURCE: Record<Slot, string[]> = {
  squat: [
    'Barbell_Squat|barbell,rack|+lowerBack',
    'Front_Barbell_Squat|barbell,rack|h +lowerBack +wrist',
    'Goblet_Squat|kettlebell',
    'Dumbbell_Squat|dumbbell',
    'Plie_Dumbbell_Squat|dumbbell',
    'Smith_Machine_Squat|smith|+lowerBack',
    'Hack_Squat|hackSquat',
    'Leg_Press|legPress',
    'Squats_-_With_Bands|band',
    'Bodyweight_Squat|',
  ],
  hinge: [
    'Barbell_Deadlift|barbell|h',
    'Romanian_Deadlift|barbell',
    'Stiff-Legged_Dumbbell_Deadlift|dumbbell',
    'Kettlebell_One-Legged_Deadlift|kettlebell|u',
    'Smith_Machine_Stiff-Legged_Deadlift|smith',
    'Pull_Through|cable',
    'Band_Good_Morning|band',
  ],
  horizontalPush: [
    'Barbell_Bench_Press_-_Medium_Grip|barbell,bench,rack|+wrist',
    'Dumbbell_Bench_Press|dumbbell,bench',
    'Dumbbell_Bench_Press_with_Neutral_Grip|dumbbell,bench',
    'Alternating_Floor_Press|kettlebell|u',
    'Smith_Machine_Bench_Press|smith,bench|+wrist',
    'Machine_Bench_Press|chestPress',
    'Cable_Chest_Press|cable',
    'Bench_Press_-_With_Bands|band,bench',
    'Pushups||+wrist',
    'Push-Up_Wide||+wrist',
    'Dips_-_Chest_Version|dipBars|h',
  ],
  horizontalPull: [
    'Bent_Over_Barbell_Row|barbell|+lowerBack',
    'One-Arm_Dumbbell_Row|dumbbell,bench|u',
    'Bent_Over_Two-Dumbbell_Row|dumbbell|+lowerBack',
    'Dumbbell_Incline_Row|dumbbell,inclineBench',
    'One-Arm_Kettlebell_Row|kettlebell|u +lowerBack',
    'Two-Arm_Kettlebell_Row|kettlebell|+lowerBack',
    'Seated_Cable_Rows|cable',
    'Leverage_Iso_Row|rowMachine',
    'Smith_Machine_Bent_Over_Row|smith|+lowerBack',
    'Suspended_Row|straps',
    'Inverted_Row|barbell,rack',
  ],
  verticalPush: [
    'Standing_Military_Press|barbell,rack|+lowerBack +wrist',
    'Seated_Dumbbell_Press|dumbbell,bench',
    'Standing_Dumbbell_Press|dumbbell|+lowerBack',
    'Arnold_Dumbbell_Press|dumbbell,bench',
    'Two-Arm_Kettlebell_Military_Press|kettlebell|+lowerBack +wrist',
    'Machine_Shoulder_Military_Press|shoulderPress',
    'Smith_Machine_Overhead_Shoulder_Press|smith,bench|+wrist',
    'Cable_Shoulder_Press|cable',
    'Shoulder_Press_-_With_Bands|band',
    'Handstand_Push-Ups||h +wrist',
  ],
  verticalPull: [
    'Pullups|pullupBar|h +shoulder +elbow',
    'Chin-Up|pullupBar|h +shoulder +elbow',
    'V-Bar_Pullup|pullupBar|h +shoulder +elbow',
    'Band_Assisted_Pull-Up|pullupBar,band|+shoulder +elbow',
    'Wide-Grip_Lat_Pulldown|cable|+shoulder',
    'Underhand_Cable_Pulldowns|cable|+elbow',
    'Close-Grip_Front_Lat_Pulldown|cable',
    'Leverage_High_Row|rowMachine',
  ],
  inclinePush: [
    'Barbell_Incline_Bench_Press_-_Medium_Grip|barbell,inclineBench,rack|+wrist',
    'Incline_Dumbbell_Press|dumbbell,inclineBench',
    'Hammer_Grip_Incline_DB_Bench_Press|dumbbell,inclineBench',
    'Smith_Machine_Incline_Bench_Press|smith,inclineBench|+wrist',
    'Incline_Cable_Chest_Press|cable,inclineBench',
    'Push-Ups_With_Feet_Elevated|bench|+wrist',
  ],
  lunge: [
    'Dumbbell_Lunges|dumbbell|u',
    'Dumbbell_Rear_Lunge|dumbbell|u',
    'Split_Squat_with_Dumbbells|dumbbell,bench|u',
    'Dumbbell_Step_Ups|dumbbell,bench|u',
    'Barbell_Lunge|barbell,rack|u +lowerBack',
    'Smith_Single-Leg_Split_Squat|smith,bench|u',
    'Suspended_Split_Squat|straps|u',
    'Bodyweight_Walking_Lunge||u',
  ],
  glutes: [
    'Barbell_Hip_Thrust|barbell,bench',
    'Barbell_Glute_Bridge|barbell',
    'One-Legged_Cable_Kickback|cable|u',
    'Hip_Lift_with_Band|band',
    'Thigh_Abductor|hipMachine',
    'Physioball_Hip_Bridge|swissBall',
    'Single_Leg_Glute_Bridge||u',
    'Butt_Lift_Bridge|',
    'Glute_Kickback||u +wrist',
  ],
  hamstringCurl: [
    'Lying_Leg_Curls|legCurl',
    'Seated_Leg_Curl|legCurl',
    'Seated_Band_Hamstring_Curl|band',
    'Ball_Leg_Curl|swissBall',
    'Platform_Hamstring_Slides|',
  ],
  legExtension: ['Leg_Extensions|legExtension', 'Single-Leg_Leg_Extension|legExtension|u'],
  chestIsolation: [
    'Dumbbell_Flyes|dumbbell,bench',
    'Incline_Dumbbell_Flyes|dumbbell,inclineBench',
    'Cable_Crossover|cable',
    'Low_Cable_Crossover|cable',
    'Butterfly|pecDeck',
    'Cross_Over_-_With_Bands|band',
  ],
  lateralRaise: [
    'Side_Lateral_Raise|dumbbell',
    'Seated_Side_Lateral_Raise|dumbbell,bench',
    'Standing_Low-Pulley_Deltoid_Raise|cable|u',
    'Lateral_Raise_-_With_Bands|band',
  ],
  rearDelt: [
    'Face_Pull|cable',
    'Reverse_Machine_Flyes|pecDeck',
    'Seated_Bent-Over_Rear_Delt_Raise|dumbbell,bench',
    'Reverse_Flyes|dumbbell,inclineBench',
    'Cable_Rear_Delt_Fly|cable',
    'Band_Pull_Apart|band',
  ],
  triceps: [
    'Triceps_Pushdown|cable',
    'Triceps_Pushdown_-_Rope_Attachment|cable',
    'Cable_Rope_Overhead_Triceps_Extension|cable|+shoulder',
    'EZ-Bar_Skullcrusher|ezBar,bench',
    'Seated_Triceps_Press|dumbbell,bench|+shoulder',
    'Standing_Dumbbell_Triceps_Extension|dumbbell|+shoulder',
    'Tricep_Dumbbell_Kickback|dumbbell',
    'Kettlebell_Overhead_Triceps_Extension|kettlebell|+shoulder',
    'Band_Skull_Crusher|band,bench',
    'Speed_Band_Overhead_Triceps|band|+shoulder',
    'Parallel_Bar_Dip|dipBars|h +shoulder',
    'Bench_Dips|bench|+shoulder +wrist',
    'Push-Ups_-_Close_Triceps_Position||h +shoulder +wrist',
  ],
  biceps: [
    'Barbell_Curl|barbell|+wrist',
    'EZ-Bar_Curl|ezBar',
    'Dumbbell_Bicep_Curl|dumbbell',
    'Hammer_Curls|dumbbell',
    'Incline_Dumbbell_Curl|dumbbell,inclineBench',
    'Concentration_Curls|dumbbell,bench|u',
    'Standing_Biceps_Cable_Curl|cable',
    'Cable_Hammer_Curls_-_Rope_Attachment|cable',
    'Machine_Preacher_Curls|preacherBench',
  ],
  calves: [
    'Standing_Calf_Raises|calfMachine',
    'Seated_Calf_Raise|calfMachine',
    'Calf_Press_On_The_Leg_Press_Machine|legPress',
    'Smith_Machine_Calf_Raise|smith',
    'Standing_Dumbbell_Calf_Raise|dumbbell',
    'Standing_Barbell_Calf_Raise|barbell,rack',
    'Calf_Raises_-_With_Bands|band',
  ],
  traps: ['Dumbbell_Shrug|dumbbell', 'Barbell_Shrug|barbell', 'Cable_Shrugs|cable'],
  adductors: ['Thigh_Adductor|hipMachine', 'Cable_Hip_Adduction|cable|u', 'Band_Hip_Adductions|band|u'],
  lowerBack: ['Hyperextensions_Back_Extensions|backExtension'],
  forearms: [
    'Seated_Dumbbell_Palms-Up_Wrist_Curl|dumbbell,bench',
    'Seated_Palm-Up_Barbell_Wrist_Curl|barbell,bench',
    'Cable_Wrist_Curl|cable',
  ],
  core: [
    'Cable_Crunch|cable|+neck +lowerBack',
    'Ab_Crunch_Machine|abMachine|+neck +lowerBack',
    'Pallof_Press|cable|u',
    'Ab_Roller|abWheel|h +lowerBack +shoulder',
    'Hanging_Leg_Raise|pullupBar|h +shoulder +hip',
    'Exercise_Ball_Crunch|swissBall|+neck',
    'Dead_Bug|',
    'Reverse_Crunch||+lowerBack +hip',
    'Crunches||+neck +lowerBack',
    'Air_Bike||+neck +lowerBack +hip',
  ],
};

export const COACH_POOL: PoolExercise[] = SLOT_IDS.flatMap((slot) =>
  POOL_SOURCE[slot].flatMap((line): PoolExercise[] => {
    const [id, gear = '', options = ''] = line.split('|');
    const exercise = getCatalogExercise(id);
    if (!exercise) return [];
    const flags = options.split(' ').filter(Boolean);
    return [
      {
        id,
        exercise,
        slot,
        gear: gear.split(',').filter(Boolean) as Gear[],
        stress: new Set<BodyArea>([
          ...SLOTS[slot].stress,
          ...flags.filter((flag) => flag.startsWith('+')).map((flag) => flag.slice(1) as BodyArea),
        ]),
        unilateral: flags.includes('u'),
        hard: flags.includes('h'),
        groups: getExerciseGroups(exercise),
      },
    ];
  })
);

/** Nombre de lignes écrites ci-dessus, pour vérifier qu'aucun identifiant n'est faux. */
export const POOL_SOURCE_SIZE = SLOT_IDS.reduce((sum, slot) => sum + POOL_SOURCE[slot].length, 0);

const POOL_BY_ID = new Map(COACH_POOL.map((item) => [item.id, item]));
export const getPoolExercise = (id: string) => POOL_BY_ID.get(id);
