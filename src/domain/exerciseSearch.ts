import { COMMON_EXERCISE_IDS } from '../data/catalog/legacyExercises';
import { MUSCLE_LABELS, EQUIPMENT_LABELS } from '../data/catalog/labels';
import type { CatalogExercise, Equipment, ExerciseLevel, Muscle } from '../models';
import { normalizeText } from '../utils/text';

export interface ExerciseFilters {
  query: string;
  /** Muscle principal recherché. */
  muscles: Muscle[];
  equipments: Equipment[];
  levels: ExerciseLevel[];
  favoritesOnly: boolean;
}

export const EMPTY_FILTERS: ExerciseFilters = {
  query: '',
  muscles: [],
  equipments: [],
  levels: [],
  favoritesOnly: false,
};

interface SearchIndex {
  name: string;
  everything: string;
}

const indexCache = new WeakMap<CatalogExercise, SearchIndex>();

function getIndex(exercise: CatalogExercise): SearchIndex {
  let index = indexCache.get(exercise);
  if (!index) {
    const name = normalizeText(exercise.name);
    const extras = [exercise.nameEn, EQUIPMENT_LABELS[exercise.equipment], ...exercise.primary.map((m) => MUSCLE_LABELS[m])];
    index = { name, everything: `${name} ${normalizeText(extras.join(' '))}` };
    indexCache.set(exercise, index);
  }
  return index;
}

/** 0 = pas de correspondance ; plus c'est grand, plus le nom colle à la recherche. */
function scoreQuery(exercise: CatalogExercise, query: string): number {
  const { name, everything } = getIndex(exercise);
  if (name === query) return 5;
  if (!query.split(' ').every((word) => everything.includes(word))) return 0;
  if (name.startsWith(query)) return 4;
  if (name.includes(query)) return 3;
  if (query.split(' ').every((word) => name.includes(word))) return 2;
  return 1;
}

const matches = <T>(selected: T[], values: T[]) => selected.length === 0 || values.some((v) => selected.includes(v));

/**
 * Filtre et trie le catalogue. Au sein d'un même filtre les choix s'additionnent (OU),
 * d'un filtre à l'autre ils se cumulent (ET).
 * Tri : pertinence, puis favoris, puis exercices courants, puis ordre alphabétique d'origine.
 */
export function searchExercises(
  catalog: CatalogExercise[],
  filters: ExerciseFilters,
  favoriteIds: ReadonlySet<string>
): CatalogExercise[] {
  const query = normalizeText(filters.query);
  // Saisie sans lettre ni chiffre (« ??? ») : rien à chercher, donc aucun résultat.
  if (!query && filters.query.trim()) return [];

  return catalog
    .map((exercise) => ({
      exercise,
      relevance: query ? scoreQuery(exercise, query) : 1,
      rank: (favoriteIds.has(exercise.id) ? 2 : 0) + (COMMON_EXERCISE_IDS.has(exercise.id) ? 1 : 0),
    }))
    .filter(
      ({ exercise, relevance }) =>
        relevance > 0 &&
        matches(filters.muscles, exercise.primary) &&
        matches(filters.equipments, [exercise.equipment]) &&
        matches(filters.levels, [exercise.level]) &&
        (!filters.favoritesOnly || favoriteIds.has(exercise.id))
    )
    .sort((a, b) => b.relevance - a.relevance || b.rank - a.rank)
    .map(({ exercise }) => exercise);
}
