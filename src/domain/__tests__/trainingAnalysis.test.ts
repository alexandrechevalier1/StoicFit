import type { SetLog } from '../../models';
import { addDaysToDateKey, parseLocalDateKey } from '../../utils/nutritionDate';
import { buildWorkoutHistory } from '../../utils/workoutHistory';
import { BODY_SLUGS } from '../bodyMap';
import { analyzeImprovements, type ImprovementContext, type ImprovementReport } from '../improvements';
import { getExerciseGroups, getGroupForSlug, MUSCLE_GROUP_IDS } from '../muscleGroups';
import { computeGroupTrend, computeMuscleVolume, findLastSession, prepareSets } from '../muscleVolume';
import { adjustTarget, getVolumeStatus, resolveTargets } from '../volumeTargets';

const TODAY = '2026-12-22';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip'; // pectoraux ; épaules et triceps en secondaire
const ROW = 'Bent_Over_Barbell_Row'; // milieu du dos ; grand dorsal, biceps, épaules en secondaire
const SQUAT = 'Barbell_Squat'; // quadriceps ; ischios, fessiers, mollets, lombaires en secondaire

let nextId = 0;
const at = (daysAgo: number, hour = 12) => {
  const date = parseLocalDateKey(addDaysToDateKey(TODAY, -daysAgo));
  date.setHours(hour);
  return date.toISOString();
};
const makeSet = (catalogId: string | undefined, daysAgo: number, changes: Partial<SetLog> = {}): SetLog => ({
  id: String((nextId += 1)),
  programId: 'p',
  seanceId: 's',
  exerciseId: `e-${catalogId}`,
  programName: 'P',
  seanceName: 'S',
  exerciseName: catalogId ?? 'Ma machine',
  catalogId,
  reps: 10,
  weightKg: 60,
  date: at(daysAgo),
  ...changes,
});
const makeSets = (count: number, catalogId: string | undefined, daysAgo: number, changes?: Partial<SetLog>) =>
  Array.from({ length: count }, () => makeSet(catalogId, daysAgo, changes));

const volumeOf = (logs: SetLog[], days = 7, secondaryWeight?: number) =>
  computeMuscleVolume(prepareSets(logs, TODAY), TODAY, days, secondaryWeight);

describe('volume par muscle', () => {
  it('compte 1 pour le muscle principal et 0,5 pour les secondaires', () => {
    const { groups } = volumeOf(makeSets(4, BENCH, 1));
    expect(groups.chest.weeklySets).toBe(4);
    expect(groups.triceps.weeklySets).toBe(2);
    expect(groups.shoulders.weeklySets).toBe(2);
    expect(groups.quadriceps.weeklySets).toBe(0);
  });

  it('applique le coefficient secondaire choisi', () => {
    expect(volumeOf(makeSets(4, BENCH, 1), 7, 0.25).groups.triceps.weeklySets).toBe(1);
    expect(volumeOf(makeSets(4, BENCH, 1), 7, 0).groups.triceps.weeklySets).toBe(0);
  });

  it('ne compte qu’une fois un groupe à la fois principal et secondaire', () => {
    expect(getExerciseGroups({ primary: ['middleBack'], secondary: ['lats', 'biceps'] }).get('back')).toBe('primary');
    expect(volumeOf(makeSets(3, ROW, 1)).groups.back.weeklySets).toBe(3);
  });

  it('exclut échauffements, séries vides, dates futures ou illisibles et cardio', () => {
    const { groups, countedSets } = volumeOf([
      makeSet(BENCH, 1),
      makeSet(BENCH, 1, { isWarmup: true }),
      makeSet(BENCH, 1, { reps: 0 }),
      makeSet(BENCH, -2),
      makeSet(BENCH, 1, { date: 'nimporte' }),
      makeSet('Running_Treadmill', 1),
    ]);
    expect(groups.chest.totalSets).toBe(1);
    expect(countedSets).toBe(1);
  });

  it('prend tout l’ancien historique (sans marquage) comme séries de travail', () => {
    const legacy = makeSet(BENCH, 1);
    expect('isWarmup' in legacy).toBe(false);
    expect(volumeOf([legacy]).groups.chest.totalSets).toBe(1);
  });

  it('respecte les bornes de la période et ramène à la semaine', () => {
    const logs = [...makeSets(3, BENCH, 0), ...makeSets(3, BENCH, 6), ...makeSets(3, BENCH, 7), ...makeSets(6, BENCH, 29), ...makeSets(5, BENCH, 200)];
    expect(volumeOf(logs, 7).groups.chest.totalSets).toBe(6);
    expect(volumeOf(logs, 30).groups.chest.totalSets).toBe(15);
    expect(volumeOf(logs, 30).groups.chest.weeklySets).toBeCloseTo(3.5);
  });

  it('ne dilue pas un historique plus court que la période', () => {
    const report = volumeOf([...makeSets(10, BENCH, 13), ...makeSets(10, BENCH, 2)], 90);
    expect(report.days).toBe(14);
    expect(report.groups.chest.weeklySets).toBe(10);
  });

  it('signale les séries sans fiche au lieu de les ignorer en silence', () => {
    const report = volumeOf([...makeSets(2, undefined, 1), makeSet('id-disparu', 1), makeSet(BENCH, 1)]);
    expect(report.unlinkedSets).toBe(3);
    expect(report.countedSets).toBe(1);
  });

  it('donne la tendance par tranche de 7 jours et la dernière séance', () => {
    const prepared = prepareSets([...makeSets(2, BENCH, 0), ...makeSets(3, BENCH, 7), ...makeSets(4, BENCH, 55), ...makeSets(9, BENCH, 56)], TODAY);
    const trend = computeGroupTrend(prepared, 'chest', TODAY);
    expect(trend.map((point) => point.sets)).toEqual([4, 0, 0, 0, 0, 0, 3, 2]);
    expect(trend[7].startKey).toBe('2026-12-16');
    expect(findLastSession(prepared, 'chest')).toEqual({ dateKey: TODAY, role: 'primary', sets: 2 });
    expect(findLastSession(prepared, 'triceps')?.role).toBe('secondary');
    expect(findLastSession(prepared, 'calves')).toBeUndefined();
  });

  it('associe chaque zone musculaire du schéma à un groupe', () => {
    const notMuscles = ['ankles', 'feet', 'hair', 'hands', 'head', 'knees', 'tibialis'];
    expect(BODY_SLUGS.filter((slug) => !getGroupForSlug(slug)).sort()).toEqual(notMuscles);
  });
});

describe('historique', () => {
  it('garde l’échauffement visible mais hors des totaux', () => {
    const [seance] = buildWorkoutHistory([makeSet(BENCH, 1, { isWarmup: true, weightKg: 20 }), makeSet(BENCH, 1, { rir: 0 })]);
    expect(seance.exercises[0].sets.map((set) => [set.isWarmup, set.rir])).toEqual([[true, undefined], [undefined, 0]]);
    expect(seance.totalReps).toBe(10);
    expect(seance.totalVolumeKg).toBe(600);
  });
});

describe('cibles', () => {
  it('dépendent du niveau et de l’objectif, sauf modification', () => {
    expect(resolveTargets('beginner', 'muscle').chest.min).toBeLessThan(resolveTargets('expert', 'muscle').chest.min);
    expect(resolveTargets('intermediate', 'maintenance').chest.min).toBeLessThan(resolveTargets('intermediate', 'muscle').chest.min);
    expect(resolveTargets('intermediate', 'muscle', { chest: { min: 3, max: 5 } }).chest).toEqual({ min: 3, max: 5 });
    for (const target of Object.values(resolveTargets('beginner', 'strength'))) expect(target.min).toBeLessThan(target.max);
  });

  it('classe le volume, bornes comprises', () => {
    const target = { min: 10, max: 20 };
    expect(getVolumeStatus(0, target)).toBe('low');
    expect(getVolumeStatus(9.9, target)).toBe('low');
    expect(getVolumeStatus(9.96, target)).toBe('onTarget');
    expect(getVolumeStatus(20, target)).toBe('onTarget');
    expect(getVolumeStatus(20.5, target)).toBe('high');
    expect(getVolumeStatus(0, { min: 0, max: 20 })).toBe('none');
  });

  it('garde le minimum sous le maximum', () => {
    expect(adjustTarget({ min: 4, max: 5 }, 'min', 5)).toEqual({ min: 5, max: 6 });
    expect(adjustTarget({ min: 4, max: 5 }, 'max', 4)).toEqual({ min: 3, max: 4 });
    expect(adjustTarget({ min: 0, max: 5 }, 'min', -1)).toEqual({ min: 0, max: 5 });
    expect(adjustTarget({ min: 0, max: 40 }, 'max', 41).max).toBe(40);
  });
});

describe('À améliorer', () => {
  const NO_TARGETS = Object.fromEntries(MUSCLE_GROUP_IDS.map((group) => [group, { min: 0, max: 40 }])) as ImprovementContext['targets'];
  const analyze = (logs: SetLog[], context: Partial<ImprovementContext> = {}) =>
    analyzeImprovements(prepareSets(logs, TODAY), TODAY, { targets: NO_TARGETS, objective: 'muscle', secondaryWeight: 0.5, ...context });
  const kinds = (report: ImprovementReport) => (report.status === 'ready' ? report.improvements.map((item) => item.kind) : report.status);
  const find = (report: ImprovementReport, kind: string) =>
    report.status === 'ready' ? report.improvements.find((item) => item.kind === kind) : undefined;

  /** 6 semaines équilibrées, deux séances par semaine, charge en légère hausse. */
  const weeks = (build: (daysAgo: number, week: number) => SetLog[]) =>
    [5, 4, 3, 2, 1, 0].flatMap((week) => [...build(week * 7 + 4, week), ...build(week * 7 + 1, week)]);
  const balanced = weeks((day, week) =>
    [BENCH, ROW, SQUAT].flatMap((id) => makeSets(3, id, day, { weightKg: 70 - week, rir: 2 }))
  );

  it('ne trouve rien à redire à un entraînement équilibré qui progresse', () => {
    expect(analyze(balanced)).toEqual({ status: 'ready', improvements: [], notes: [] });
  });

  it('dit quand les données sont insuffisantes, et pourquoi', () => {
    expect(analyze([])).toMatchObject({ status: 'insufficient' });
    expect(analyze(makeSets(30, BENCH, 1))).toMatchObject({ status: 'insufficient', message: expect.stringContaining('Pas encore assez') });
    expect(analyze(makeSets(30, BENCH, 60))).toMatchObject({ status: 'insufficient', message: expect.stringContaining('4 semaines') });
    const unlinked = weeks((day) => [...makeSets(4, undefined, day), ...makeSets(4, BENCH, day)]);
    expect(analyze(unlinked)).toMatchObject({ status: 'insufficient', message: expect.stringContaining('sans fiche') });
  });

  it('repère un muscle délaissé, chiffres à l’appui', () => {
    const item = find(analyze(balanced, { targets: { ...NO_TARGETS, chest: { min: 12, max: 20 }, calves: { min: 7, max: 20 } } }), 'neglected');
    expect(item?.group).toBe('calves');
    expect(item?.fact).toContain('3 séries par semaine');
    expect(item?.fact).toContain('Aussi en retrait : pectoraux');
  });

  it('repère un excès de poussée, puis de tirage', () => {
    const pushy = weeks((day, week) => [...makeSets(5, BENCH, day, { weightKg: 70 - week, rir: 2 }), ...makeSets(2, ROW, day, { weightKg: 70 - week, rir: 2 }), ...makeSets(4, SQUAT, day, { weightKg: 90 - week, rir: 2 })]);
    const item = find(analyze(pushy), 'pushPull');
    expect(item?.title).toContain('poussée que de tirage');
    expect(item?.fact).toContain('40 séries de poussée');
    const pully = pushy.map((log) => ({ ...log, catalogId: log.catalogId === BENCH ? ROW : log.catalogId === ROW ? BENCH : SQUAT }));
    expect(find(analyze(pully), 'pushPull')?.title).toContain('tirage que de poussée');
  });

  it('repère un bas du corps en retrait, sans répéter le muscle délaissé du même côté', () => {
    const upperOnly = balanced.filter((log) => log.catalogId !== SQUAT);
    expect(find(analyze(upperOnly), 'upperLower')?.title).toBe('Bas du corps en retrait');
    const report = analyze(upperOnly, { targets: { ...NO_TARGETS, quadriceps: { min: 10, max: 20 } } });
    expect(kinds(report)).toEqual(['neglected']);
  });

  it('repère un plateau, mais pas en entretien', () => {
    const flat = balanced.map((log) => (log.catalogId === BENCH ? { ...log, weightKg: 80 } : log));
    expect(find(analyze(flat), 'stagnation')?.fact).toContain('10 × 80 kg, contre 10 × 80 kg');
    expect(find(analyze(flat, { objective: 'maintenance' }), 'stagnation')).toBeUndefined();
  });

  it('compte une répétition de plus comme un progrès', () => {
    const moreReps = weeks((day, week) => [BENCH, ROW, SQUAT].flatMap((id) => makeSets(3, id, day, { reps: 12 - week, rir: 2 })));
    expect(find(analyze(moreReps), 'stagnation')).toBeUndefined();
  });

  it('repère des séries trop loin de l’échec sans pousser à l’échec systématique', () => {
    const easy = balanced.map((log) => ({ ...log, rir: 5 }));
    const item = find(analyze(easy), 'farFromFailure');
    expect(item?.fact).toContain('100 %');
    expect(item?.action).toContain('1 à 3 répétitions en réserve');
    expect(item?.action).toContain('n’est pas nécessaire');
    expect(kinds(analyze(balanced.map((log) => ({ ...log, rir: 0 }))))).toEqual([]);
  });

  it('signale l’absence de RIR au lieu de conclure', () => {
    const report = analyze(balanced.map(({ rir: _rir, ...log }) => log));
    expect(kinds(report)).toEqual([]);
    expect(report).toMatchObject({ notes: [expect.stringContaining('Proximité de l’échec non évaluée')] });
  });

  it('repère une fréquence insuffisante : profil non tenu ou muscle concentré sur un jour', () => {
    expect(find(analyze(balanced, { plannedDaysPerWeek: 5 }), 'frequency')?.fact).toContain('2 jours');
    expect(find(analyze(balanced, { plannedDaysPerWeek: 3 }), 'frequency')).toBeUndefined();
    const crowded = [35, 28, 21, 14, 7, 0].flatMap((day, index) => [BENCH, ROW, SQUAT].flatMap((id) => makeSets(12, id, day, { weightKg: 60 + index, rir: 2 })));
    expect(find(analyze(crowded), 'frequency')?.title).toContain('tout sur une séance');
  });

  it('repère une hausse de charge brusque, pas un petit palier ni un simple passage en séries courtes', () => {
    const withLast = (changes: Partial<SetLog>) => [...balanced, makeSet(BENCH, 0, { rir: 2, ...changes })];
    expect(kinds(analyze(withLast({ weightKg: 85 })))[0]).toBe('loadJump');
    expect(find(analyze(withLast({ weightKg: 72.5 })), 'loadJump')).toBeUndefined();
    expect(find(analyze(withLast({ weightKg: 80, reps: 3 })), 'loadJump')).toBeUndefined();
  });

  it('repère une hausse brusque du nombre de séries', () => {
    const spike = [...balanced, ...[BENCH, ROW, SQUAT].flatMap((id) => makeSets(5, id, 0, { weightKg: 70, rir: 2 }))];
    expect(find(analyze(spike), 'volumeJump')?.fact).toContain('33 séries');
  });

  it('s’arrête à trois priorités', () => {
    const messy = weeks((day) => makeSets(12, BENCH, day, { rir: 5, weightKg: 60 }));
    const report = analyze([...messy, makeSet(BENCH, 0, { weightKg: 90, rir: 5 })], { targets: resolveTargets('intermediate', 'muscle'), plannedDaysPerWeek: 5 });
    expect(kinds(report)).toHaveLength(3);
    expect(kinds(report)[0]).toBe('loadJump');
  });
});
