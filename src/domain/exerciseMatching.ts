import { CATALOG, getCatalogExercise } from '../data/catalog';
import { LEGACY_EXERCISE_IDS } from '../data/catalog/legacyExercises';
import type { Program, SetLog } from '../models';
import { normalizeText } from '../utils/text';

const ID_BY_NAME = new Map<string, string>();
// Ordre de priorité : ancienne liste, noms français, puis noms anglais.
for (const [name, id] of Object.entries(LEGACY_EXERCISE_IDS)) ID_BY_NAME.set(normalizeText(name), id);
for (const key of ['name', 'nameEn'] as const) {
  for (const exercise of CATALOG) {
    const name = normalizeText(exercise[key]);
    if (!ID_BY_NAME.has(name)) ID_BY_NAME.set(name, exercise.id);
  }
}

/**
 * Retrouve l'exercice du catalogue qui porte ce nom (accents, casse et ponctuation ignorés).
 * Aucune approximation : un nom inconnu reste un exercice personnalisé, à rattacher à la main.
 */
export function matchCatalogId(name: string): string | undefined {
  return ID_BY_NAME.get(normalizeText(name));
}

export interface UnlinkedExercise {
  name: string;
  /** Séries enregistrées sous ce nom. */
  setCount: number;
}

/** Exercices (modèles et historique) sans lien avec le catalogue, regroupés par nom. */
export function listUnlinkedExercises(programs: Program[], setLogs: SetLog[]): UnlinkedExercise[] {
  const byName = new Map<string, UnlinkedExercise>();
  const add = (name: string, catalogId: string | undefined, sets: number) => {
    const key = nameKey(name);
    if (!key || getCatalogExercise(catalogId)) return;
    const entry = byName.get(key) ?? { name: name.trim(), setCount: 0 };
    entry.setCount += sets;
    byName.set(key, entry);
  };

  programs.forEach((p) => p.seances.forEach((s) => s.exercises.forEach((e) => add(e.name, e.catalogId, 0))));
  setLogs.forEach((log) => add(log.exerciseName, log.catalogId, 1));

  return [...byName.values()].sort((a, b) => b.setCount - a.setCount || a.name.localeCompare(b.name, 'fr'));
}

/** Même règle de regroupement que l'historique : espaces de bord et casse ignorés. */
export const nameKey = (name: string) => name.trim().toLocaleLowerCase();
