import type { CatalogExercise } from '../../models';
import exercises from './exercises.json';

/** Catalogue embarqué, trié par nom. Généré par scripts/catalog/build.mjs. */
export const CATALOG = exercises as CatalogExercise[];

const CATALOG_BY_ID = new Map(CATALOG.map((exercise) => [exercise.id, exercise]));

export function getCatalogExercise(id: string | undefined): CatalogExercise | undefined {
  return id === undefined ? undefined : CATALOG_BY_ID.get(id);
}
