/**
 * ATTENTION : la base est libre (Unlicense), mais PAS ses images, dont l'origine n'est pas établie.
 * Elles ne sont produites qu'avec --with-images, pour un essai privé : ne pas les publier (voir CREDITS.md).
 *
 * Construit le catalogue embarqué à partir de free-exercise-db et des textes français de `fr/`.
 *
 *   node scripts/catalog/build.mjs <dossier du clone de free-exercise-db> [--with-images]
 *
 * Produit :
 *   src/data/catalog/exercises.json          données du catalogue
 *   src/media/bundledFrames.generated.ts     table des images embarquées
 *   assets/exercises/*.webp                  images de départ et d'arrivée
 *   scripts/catalog/RAPPORT.md               exercices sans média et exercices écartés
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(HERE, '..', '..');
const IMAGE_DIR = join(ROOT, 'assets', 'exercises');
const IMAGE_WIDTH = 480;
const IMAGE_QUALITY = 60;

const [source, ...flags] = process.argv.slice(2);
if (!source) {
  console.error('Usage : node scripts/catalog/build.mjs <clone de free-exercise-db> [--with-images]');
  process.exit(1);
}

const EQUIPMENT = {
  'body only': 'bodyweight',
  dumbbell: 'dumbbell',
  barbell: 'barbell',
  'e-z curl bar': 'ezBar',
  kettlebells: 'kettlebell',
  machine: 'machine',
  cable: 'cable',
  bands: 'band',
  'medicine ball': 'medicineBall',
  'exercise ball': 'swissBall',
  other: 'other',
};

// Erreurs de matériel relevées dans la source.
const EQUIPMENT_FIXES = {
  Smith_Incline_Shoulder_Raise: 'machine',
  'Weighted_Sit-Ups_-_With_Bands': 'band',
  'Band_Assisted_Pull-Up': 'band',
  Seated_Band_Hamstring_Curl: 'band',
};

const MUSCLES = {
  abdominals: 'abdominals',
  abductors: 'abductors',
  adductors: 'adductors',
  biceps: 'biceps',
  calves: 'calves',
  chest: 'chest',
  forearms: 'forearms',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  lats: 'lats',
  'lower back': 'lowerBack',
  'middle back': 'middleBack',
  neck: 'neck',
  quadriceps: 'quadriceps',
  shoulders: 'shoulders',
  traps: 'traps',
  triceps: 'triceps',
};

const errors = [];
const lookup = (table, key, where) => {
  if (!(key in table)) errors.push(`${where} : valeur inconnue « ${key} »`);
  return table[key];
};

// --- Lecture des sources ---

const all = JSON.parse(readFileSync(join(source, 'dist', 'exercises.json'), 'utf8'));
const isExcluded = (e) => e.category === 'stretching' || e.equipment === 'foam roll';
const kept = all.filter((e) => !isExcluded(e));
const excluded = all.filter(isExcluded);

const french = new Map();
const names = new Map();
for (const file of readdirSync(join(HERE, 'fr')).filter((f) => f.endsWith('.txt')).sort()) {
  readFileSync(join(HERE, 'fr', file), 'utf8').split(/\r?\n/).forEach((line, index) => {
    if (!line.trim() || line.startsWith('#')) return;
    const where = `${file}:${index + 1}`;
    const parts = line.split('|');
    if (parts.length !== 4) return errors.push(`${where} : ${parts.length} champs au lieu de 4`);
    const [id, family, name, rawSteps] = parts.map((p) => p.trim());
    const steps = rawSteps.split('~').map((s) => s.trim()).filter(Boolean);
    if (french.has(id)) errors.push(`${where} : identifiant en double ${id}`);
    const nameKey = name.toLocaleLowerCase('fr');
    if (names.has(nameKey)) errors.push(`${where} : nom en double « ${name} » (${names.get(nameKey)})`);
    if (steps.length < 2) errors.push(`${where} : consignes incomplètes`);
    names.set(nameKey, id);
    french.set(id, { family, name, steps });
  });
}

const keptIds = new Set(kept.map((e) => e.id));
for (const id of french.keys()) if (!keptIds.has(id)) errors.push(`${id} : traduit mais absent de la source`);

// --- Fusion ---

// Les noms de fichiers deviennent des ressources Android : minuscules, chiffres et _ uniquement.
const fileSlug = (id) => id.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const catalog = [];
const media = [];
const slugs = new Map();
for (const e of kept) {
  const fr = french.get(e.id);
  if (!fr) {
    errors.push(`${e.id} : traduction manquante`);
    continue;
  }
  const primary = e.primaryMuscles.map((m) => lookup(MUSCLES, m, e.id));
  if (primary.length === 0) errors.push(`${e.id} : aucun muscle principal`);
  catalog.push({
    id: e.id,
    name: fr.name,
    nameEn: e.name,
    family: fr.family,
    level: e.level,
    equipment: EQUIPMENT_FIXES[e.id] ?? lookup(EQUIPMENT, e.equipment, e.id),
    category: e.category,
    mechanic: e.mechanic ?? null,
    primary,
    secondary: e.secondaryMuscles.map((m) => lookup(MUSCLES, m, e.id)).filter((m) => !primary.includes(m)),
    steps: fr.steps,
  });

  const files = [0, 1].map((n) => join(source, 'exercises', e.id, `${n}.jpg`));
  if (files.every(existsSync)) {
    const slug = fileSlug(e.id);
    if (slugs.has(slug)) errors.push(`${e.id} : même nom de fichier que ${slugs.get(slug)}`);
    slugs.set(slug, e.id);
    media.push({ id: e.id, slug, files });
  }
}

if (errors.length > 0) {
  console.error(`${errors.length} erreur(s) :\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

catalog.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
media.sort((a, b) => (a.id < b.id ? -1 : 1));

// --- Écriture ---

const jsonPath = join(ROOT, 'src', 'data', 'catalog', 'exercises.json');
writeFileSync(jsonPath, `[\n${catalog.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);

const withImages = flags.includes('--with-images');
const lines = (withImages ? media : []).map(
  ({ id, slug }) =>
    `  ${JSON.stringify(id)}: () => [require('../../assets/exercises/${slug}_0.webp'), require('../../assets/exercises/${slug}_1.webp')],`
);
writeFileSync(
  join(ROOT, 'src', 'media', 'bundledFrames.generated.ts'),
  `// Fichier généré par scripts/catalog/build.mjs : ne pas modifier à la main.
import type { ImageSourcePropType } from 'react-native';

type Frames = readonly [start: ImageSourcePropType, end: ImageSourcePropType];

export const BUNDLED_FRAMES: Readonly<Record<string, () => Frames>> = {
${lines.map((line) => `${line}\n`).join('')}};
`
);

const withMedia = new Set(media.map((m) => m.id));
const missing = catalog.filter((e) => !withMedia.has(e.id));
const list = (items) => items.map((i) => `- ${i}`).join('\n');
writeFileSync(
  join(HERE, 'RAPPORT.md'),
  `# Rapport de construction du catalogue

Fichier généré par \`build.mjs\`.

- Exercices dans la source : ${all.length}
- Exercices retenus : ${catalog.length}
- Avec images de départ et d'arrivée dans la source : ${media.length} (non incluses dans le dépôt, voir CREDITS.md)

## Sans média exploitable (${missing.length})

Ces exercices restent dans l'app, avec la mention « Pas encore d'animation ».

${list(missing.map((e) => `${e.name} (\`${e.id}\`)`))}

## Écartés : étirements et rouleau de massage (${excluded.length})

${list(excluded.map((e) => `${e.name} (\`${e.id}\`)`))}
`
);

if (withImages) {
  const { default: sharp } = await import('sharp');
  // Le dossier ne contient que des fichiers produits par ce script.
  rmSync(IMAGE_DIR, { recursive: true, force: true });
  mkdirSync(IMAGE_DIR, { recursive: true });
  const jobs = media.flatMap(({ slug, files }) => files.map((file, n) => ({ file, out: join(IMAGE_DIR, `${slug}_${n}.webp`) })));
  const worker = async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) {
      await sharp(job.file).resize({ width: IMAGE_WIDTH, withoutEnlargement: true }).webp({ quality: IMAGE_QUALITY }).toFile(job.out);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
}

console.log(`${catalog.length} exercices, ${media.length} avec images, ${missing.length} sans, ${excluded.length} écartés.`);
