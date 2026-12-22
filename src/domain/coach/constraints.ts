/** Matériel détaillé : le catalogue dit « barre », pas s'il faut aussi un banc ou un rack. */
export const GEAR_LABELS = {
  dumbbell: 'Haltères',
  barbell: 'Barre et disques',
  ezBar: 'Barre EZ',
  kettlebell: 'Kettlebells',
  bench: 'Banc plat',
  inclineBench: 'Banc inclinable',
  rack: 'Rack à squat',
  pullupBar: 'Barre de traction',
  dipBars: 'Barres à dips',
  band: 'Élastiques',
  straps: 'Sangles (TRX)',
  abWheel: 'Roulette abdominale',
  swissBall: 'Ballon de gym',
  cable: 'Poulies',
  smith: 'Smith machine',
  legPress: 'Presse à cuisses',
  hackSquat: 'Hack squat',
  legExtension: 'Leg extension',
  legCurl: 'Leg curl',
  hipMachine: 'Abducteurs / adducteurs',
  calfMachine: 'Machine à mollets',
  chestPress: 'Presse pectoraux',
  pecDeck: 'Pec deck',
  shoulderPress: 'Presse épaules',
  rowMachine: 'Machine à rowing',
  backExtension: 'Banc à lombaires',
  abMachine: 'Machine à abdominaux',
  preacherBench: 'Pupitre à biceps',
} as const;

export type Gear = keyof typeof GEAR_LABELS;

export const ALL_GEAR = Object.keys(GEAR_LABELS) as Gear[];

export const GEAR_GROUPS: { title: string; gear: Gear[] }[] = [
  { title: 'Poids libres', gear: ['dumbbell', 'barbell', 'ezBar', 'kettlebell', 'bench', 'inclineBench', 'rack'] },
  { title: 'Petit matériel', gear: ['pullupBar', 'dipBars', 'band', 'straps', 'abWheel', 'swissBall'] },
  {
    title: 'Machines',
    gear: [
      'cable', 'smith', 'legPress', 'hackSquat', 'legExtension', 'legCurl', 'hipMachine', 'calfMachine',
      'chestPress', 'pecDeck', 'shoulderPress', 'rowMachine', 'backExtension', 'abMachine', 'preacherBench',
    ],
  },
];

export const GEAR_PRESETS: { label: string; gear: Gear[] }[] = [
  { label: 'Salle complète', gear: ALL_GEAR },
  { label: 'Haltères et banc', gear: ['dumbbell', 'bench', 'inclineBench'] },
  { label: 'Sans matériel', gear: [] },
];

/** Matériel dont la charge maximale compte (à la maison, surtout). */
export type LoadedGear = 'dumbbell' | 'barbell' | 'kettlebell';

export const MAX_LOAD_LABELS: Record<LoadedGear, string> = {
  dumbbell: 'Haltères, par haltère',
  barbell: 'Barre chargée, au total',
  kettlebell: 'Kettlebell la plus lourde',
};

export const BODY_AREA_LABELS = {
  neck: 'Cou',
  shoulder: 'Épaule',
  elbow: 'Coude',
  wrist: 'Poignet',
  lowerBack: 'Bas du dos',
  hip: 'Hanche',
  knee: 'Genou',
  ankle: 'Cheville',
} as const;

export type BodyArea = keyof typeof BODY_AREA_LABELS;

export const BODY_AREAS = Object.keys(BODY_AREA_LABELS) as BodyArea[];
