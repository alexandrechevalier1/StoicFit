import { COMMON_EXERCISE_IDS } from '../data/catalog/legacyExercises';
import type { CatalogExercise, Equipment, MovementFamily } from '../models';

const LEVEL_RANK = { beginner: 0, intermediate: 1, expert: 2 } as const;
const MAX_PER_EQUIPMENT = 2;

/** Familles interchangeables à défaut d'un mouvement identique. */
const RELATED_FAMILIES: Partial<Record<MovementFamily, MovementFamily[]>> = {
  SQ: ['LP', 'LU'],
  LP: ['SQ', 'LU'],
  LU: ['SQ', 'LP'],
  LE: ['SQ', 'LP', 'LU'],
  HI: ['HT', 'BE', 'LC'],
  HT: ['HI', 'AD'],
  LC: ['HI', 'HT'],
  BE: ['HI', 'HT'],
  HP: ['PS', 'DI', 'FL'],
  PS: ['HP', 'DI', 'FL'],
  DI: ['HP', 'PS', 'TR'],
  FL: ['HP', 'PS'],
  VP: ['LR', 'HP'],
  LR: ['VP', 'RD'],
  RD: ['LR', 'RO', 'RW'],
  RO: ['RD'],
  PU: ['RW', 'PO'],
  RW: ['PU', 'RD'],
  PO: ['PU'],
  TR: ['DI', 'PS'],
  CR: ['LG', 'TW', 'PL'],
  LG: ['CR', 'PL'],
  PL: ['CR', 'LG', 'TW'],
  TW: ['CR', 'PL'],
};

/** Efforts d'une autre nature : un sprint ne remplace pas une presse, même s'il vise les cuisses. */
const SPECIFIC_CATEGORIES = ['cardio', 'plyometrics', 'strongman', 'olympic weightlifting'];
const nature = (exercise: CatalogExercise) =>
  SPECIFIC_CATEGORIES.includes(exercise.category) ? exercise.category : 'strength';

const countShared = <T>(a: T[], b: T[]) => a.filter((value) => b.includes(value)).length;

function similarity(reference: CatalogExercise, candidate: CatalogExercise): number {
  const sharedPrimary = countShared(reference.primary, candidate.primary);
  if (sharedPrimary === 0) return 0;

  const sameFamily = reference.family === candidate.family;
  if (!sameFamily && nature(reference) !== nature(candidate)) return 0;
  const isRelated = RELATED_FAMILIES[reference.family]?.includes(candidate.family) ?? false;
  const primaryRatio = sharedPrimary / Math.max(reference.primary.length, candidate.primary.length);
  const secondaryRatio =
    countShared(reference.secondary, candidate.secondary) /
    Math.max(1, reference.secondary.length, candidate.secondary.length);

  return (
    (sameFamily ? 5 : isRelated ? 3 : 0) +
    3 * primaryRatio +
    2 * secondaryRatio +
    (COMMON_EXERCISE_IDS.has(candidate.id) ? 1.5 : 0) +
    (reference.mechanic === candidate.mechanic ? 1 : 0) -
    0.75 * Math.abs(LEVEL_RANK[reference.level] - LEVEL_RANK[candidate.level])
  );
}

export interface SimilarOptions {
  limit?: number;
  /** Matériel disponible : seuls ces équipements sont proposés. */
  equipments?: Equipment[];
}

/**
 * Exercices qui travaillent le même muscle principal, les plus proches d'abord.
 * On limite le nombre de propositions par matériel, pour offrir une vraie alternative
 * quand une machine est occupée ou absente.
 */
export function findSimilarExercises(
  reference: CatalogExercise,
  catalog: CatalogExercise[],
  { limit = 6, equipments }: SimilarOptions = {}
): CatalogExercise[] {
  const ranked = catalog
    .filter((e) => e.id !== reference.id && (!equipments || equipments.includes(e.equipment)))
    .map((exercise) => ({ exercise, score: similarity(reference, exercise) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name, 'fr'))
    .map(({ exercise }) => exercise);

  const perEquipment = new Map<Equipment, number>();
  const diverse: CatalogExercise[] = [];
  const overflow: CatalogExercise[] = [];
  for (const exercise of ranked) {
    const used = perEquipment.get(exercise.equipment) ?? 0;
    if (used < MAX_PER_EQUIPMENT) {
      perEquipment.set(exercise.equipment, used + 1);
      diverse.push(exercise);
    } else {
      overflow.push(exercise);
    }
    if (diverse.length === limit) break;
  }
  return [...diverse, ...overflow].slice(0, limit);
}
