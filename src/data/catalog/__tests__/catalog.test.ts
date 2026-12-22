import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG, getCatalogExercise } from '..';
import { COMMON_MISTAKES } from '../commonMistakes';
import { EQUIPMENTS, LEVELS, MUSCLES } from '../labels';
import { LEGACY_EXERCISE_IDS } from '../legacyExercises';
import { getExerciseMedia } from '../../../media/exerciseMedia';

const ROOT = join(__dirname, '..', '..', '..', '..');

describe('catalogue embarqué', () => {
  it('contient plusieurs centaines d’exercices, identifiants et noms uniques', () => {
    expect(CATALOG).toHaveLength(776);
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((e) => e.name.toLocaleLowerCase('fr'))).size).toBe(CATALOG.length);
  });

  it('n’a que des fiches complètes et des valeurs connues', () => {
    for (const e of CATALOG) {
      expect(e.name.trim()).not.toBe('');
      expect(e.steps.length).toBeGreaterThanOrEqual(2);
      expect(e.primary.length).toBeGreaterThan(0);
      expect(MUSCLES).toEqual(expect.arrayContaining([...e.primary, ...e.secondary]));
      expect(e.primary.filter((m) => e.secondary.includes(m))).toEqual([]);
      expect(EQUIPMENTS).toContain(e.equipment);
      expect(LEVELS).toContain(e.level);
      expect(COMMON_MISTAKES[e.family]?.length).toBeGreaterThan(0);
    }
  });

  it('couvre tous les types de matériel demandés', () => {
    const used = new Set(CATALOG.map((e) => e.equipment));
    for (const equipment of ['bodyweight', 'dumbbell', 'barbell', 'machine', 'cable', 'band', 'kettlebell'] as const) {
      expect(used).toContain(equipment);
    }
  });

  it('rattache chaque exercice de l’ancienne liste à une fiche existante', () => {
    const legacyNames: string[] = require('../../../domain/__tests__/legacyNames.json');
    expect(legacyNames).toHaveLength(67);
    for (const name of legacyNames) {
      expect([name, getCatalogExercise(LEGACY_EXERCISE_IDS[name])?.id]).toEqual([name, expect.any(String)]);
    }
  });
});

describe('médias', () => {
  // Le dépôt ne contient pas les images (droits non établis) : la table est vide,
  // ou complète après `build.mjs --with-images`.
  const generated = readFileSync(join(ROOT, 'src', 'media', 'bundledFrames.generated.ts'), 'utf8');
  const referenced = [...generated.matchAll(/assets\/exercises\/([a-z0-9_]+\.webp)/g)].map((m) => m[1]);

  it('signale tous les exercices sans animation dans le rapport', () => {
    const missing = CATALOG.filter((e) => !getExerciseMedia(e.id));
    expect(missing).toHaveLength(referenced.length === 0 ? CATALOG.length : 24);
    if (referenced.length === 0) return;
    const report = readFileSync(join(ROOT, 'scripts', 'catalog', 'RAPPORT.md'), 'utf8');
    for (const e of missing) expect(report).toContain(`\`${e.id}\``);
  });

  it('ne référence que des fichiers présents', () => {
    expect([0, 752 * 2]).toContain(referenced.length);
    expect(new Set(referenced).size).toBe(referenced.length);
    expect(referenced.filter((file) => !existsSync(join(ROOT, 'assets', 'exercises', file)))).toEqual([]);
  });

  it('ne confond pas un identifiant avec une propriété d’objet', () => {
    expect(getExerciseMedia('toString')).toBeUndefined();
  });
});
