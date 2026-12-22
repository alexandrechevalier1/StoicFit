import { CATALOG, getCatalogExercise } from '../../data/catalog';
import type { CatalogExercise, Program, SetLog } from '../../models';
import { BODY_SLUGS, getExerciseBodyParts, MUSCLE_SLUGS } from '../bodyMap';
import { listUnlinkedExercises, matchCatalogId } from '../exerciseMatching';
import { EMPTY_FILTERS, searchExercises, type ExerciseFilters } from '../exerciseSearch';
import { findSimilarExercises } from '../similarExercises';

const NO_FAVORITES = new Set<string>();
const search = (filters: Partial<ExerciseFilters>, favorites: ReadonlySet<string> = NO_FAVORITES) =>
  searchExercises(CATALOG, { ...EMPTY_FILTERS, ...filters }, favorites);
const get = (id: string) => getCatalogExercise(id) as CatalogExercise;

describe('matchCatalogId', () => {
  it('ignore accents, casse, espaces et type d’apostrophe', () => {
    expect(matchCatalogId('  developpe COUCHE barre ')).toBe('Barbell_Bench_Press_-_Medium_Grip');
    expect(matchCatalogId("Shrugs (haussements d'épaules)")).toBe('Dumbbell_Shrug');
  });

  it('reconnaît les noms anglais', () => {
    expect(matchCatalogId('Goblet Squat')).toBe('Goblet_Squat');
  });

  it('ne devine pas : un nom approchant reste non rattaché', () => {
    expect(matchCatalogId('Développé couché machine de la salle')).toBeUndefined();
    expect(matchCatalogId('')).toBeUndefined();
  });
});

describe('listUnlinkedExercises', () => {
  it('regroupe modèles et historique par nom et compte les séries', () => {
    const programs = [
      { id: 'p', name: 'P', seances: [{ id: 's', name: 'S', date: '', exercises: [
        { id: 'e1', name: 'Ma machine' },
        { id: 'e2', name: 'Squat', catalogId: 'Barbell_Squat' },
      ] }] },
    ] as Program[];
    const log = (id: string, exerciseName: string, catalogId?: string) => ({ id, exerciseName, catalogId }) as SetLog;
    const logs = [log('1', 'ma machine '), log('2', 'Ma machine'), log('3', 'Squat', 'Barbell_Squat'), log('4', 'Autre', 'id-disparu')];
    expect(listUnlinkedExercises(programs, logs)).toEqual([
      { name: 'Ma machine', setCount: 2 },
      { name: 'Autre', setCount: 1 },
    ]);
  });
});

describe('searchExercises', () => {
  it('renvoie tout sans filtre, exercices courants d’abord', () => {
    const all = search({});
    expect(all).toHaveLength(CATALOG.length);
    expect(all.slice(0, 60).map((e) => e.id)).toContain('Barbell_Squat');
  });

  it('place le nom exact en premier, sans tenir compte des accents', () => {
    expect(search({ query: 'souleve de terre' })[0].id).toBe('Barbell_Deadlift');
  });

  it('trouve par nom anglais, par muscle et par mots dans le désordre', () => {
    expect(search({ query: 'lat pulldown' }).map((e) => e.id)).toContain('Wide-Grip_Lat_Pulldown');
    expect(search({ query: 'haltères incliné développé' }).map((e) => e.id)).toContain('Incline_Dumbbell_Press');
    expect(search({ query: 'mollets' }).length).toBeGreaterThan(5);
  });

  it('cumule les filtres entre eux et additionne les choix d’un même filtre', () => {
    const results = search({ muscles: ['chest', 'triceps'], equipments: ['dumbbell'], levels: ['beginner'] });
    expect(results.length).toBeGreaterThan(0);
    for (const e of results) {
      expect(e.primary.some((m) => m === 'chest' || m === 'triceps')).toBe(true);
      expect(e.equipment).toBe('dumbbell');
      expect(e.level).toBe('beginner');
    }
  });

  it('limite aux favoris et les remonte dans la liste', () => {
    const favorites = new Set(['Yoke_Walk']);
    expect(search({ favoritesOnly: true }, favorites).map((e) => e.id)).toEqual(['Yoke_Walk']);
    expect(search({}, favorites)[0].id).toBe('Yoke_Walk');
  });

  it('ne renvoie rien pour une saisie sans correspondance', () => {
    expect(search({ query: 'zzzz' })).toEqual([]);
    expect(search({ query: '???' })).toEqual([]);
  });
});

describe('findSimilarExercises', () => {
  it('propose le même muscle principal, sans l’exercice lui-même', () => {
    const bench = get('Barbell_Bench_Press_-_Medium_Grip');
    const similar = findSimilarExercises(bench, CATALOG);
    expect(similar).toHaveLength(6);
    expect(similar.every((e) => e.id !== bench.id && e.primary.includes('chest'))).toBe(true);
    expect(new Set(similar.map((e) => e.equipment)).size).toBeGreaterThanOrEqual(3);
  });

  it('respecte strictement le matériel disponible', () => {
    const similar = findSimilarExercises(get('Leg_Press'), CATALOG, { equipments: ['bodyweight', 'dumbbell'], limit: 10 });
    expect(similar).toHaveLength(10);
    expect(similar.every((e) => e.equipment === 'bodyweight' || e.equipment === 'dumbbell')).toBe(true);
  });

  it('ne remplace pas un exercice de force par du cardio ou des sauts', () => {
    const families = findSimilarExercises(get('Leg_Press'), CATALOG).map((e) => e.family);
    expect(families.filter((f) => !['LP', 'SQ', 'LU'].includes(f))).toEqual([]);
  });

  it('trouve un équivalent pour tous les exercices sauf quatre, sans vraie alternative', () => {
    expect(CATALOG.filter((e) => findSimilarExercises(e, CATALOG).length === 0).map((e) => e.id).sort()).toEqual([
      'Forward_Drag_with_Press',
      'Kneeling_Jump_Squat',
      'Supine_Chest_Throw',
      'Swimming_Breaststroke',
    ]);
  });
});

describe('getExerciseBodyParts', () => {
  it('place chaque muscle sur une zone existante', () => {
    expect(BODY_SLUGS).toEqual(expect.arrayContaining(Object.values(MUSCLE_SLUGS).flat()));
  });

  it('le muscle principal l’emporte sur le secondaire pour une même zone', () => {
    expect(getExerciseBodyParts({ primary: ['lats'], secondary: ['middleBack', 'biceps'] })).toEqual([
      { slug: 'upper-back', intensity: 2 },
      { slug: 'biceps', intensity: 1 },
    ]);
  });
});
