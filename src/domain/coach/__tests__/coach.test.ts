import type { ExerciseLevel, SetLog } from '../../../models';
import { addDaysToDateKey, parseLocalDateKey } from '../../../utils/nutritionDate';
import { MUSCLE_GROUP_IDS, type MuscleGroup } from '../../muscleGroups';
import { prepareSets } from '../../muscleVolume';
import { resolveTargets, type TrainingObjective } from '../../volumeTargets';
import { ALL_GEAR, BODY_AREAS, GEAR_GROUPS, GEAR_PRESETS, type Gear } from '../constraints';
import { generateProgram, generateSession, listReplacements, replaceExercise, type CoachRequest, type Focus } from '../generator';
import { suggestLoad } from '../loads';
import { estimateMinutes, shortenSession, validateSession, type SessionPlan } from '../plan';
import { COACH_POOL, getPoolExercise, POOL_SOURCE_SIZE } from '../pool';
import { applyWeek, buildWeeks, getCurrentWeek } from '../progression';

const TODAY = '2026-12-22';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const SQUAT = 'Barbell_Squat';
const ROW = 'Bent_Over_Barbell_Row';

let nextId = 0;
const makeSets = (count: number, catalogId: string, daysAgo: number, changes: Partial<SetLog> = {}): SetLog[] =>
  Array.from({ length: count }, () => {
    const date = parseLocalDateKey(addDaysToDateKey(TODAY, -daysAgo));
    date.setHours(12);
    return {
      id: String((nextId += 1)), programId: 'p', seanceId: 's', exerciseId: catalogId, programName: 'P', seanceName: 'S',
      exerciseName: catalogId, catalogId, reps: 8, weightKg: 80, date: date.toISOString(), ...changes,
    };
  });

const makeRequest = ({ setLogs = [], ...changes }: Partial<CoachRequest> = {}): CoachRequest => {
  const level = changes.level ?? 'intermediate';
  const objective = changes.objective ?? 'muscle';
  return {
    level, objective, targets: resolveTargets(level, objective), secondaryWeight: 0.5, maxLoads: {}, minutes: 60, daysPerWeek: 4,
    priorityGroups: [], favoriteIds: [], gear: ALL_GEAR, discomforts: [], avoidedIds: [], todayKey: TODAY, seed: 0,
    setLogs, prepared: prepareSets(setLogs, TODAY), ...changes,
  };
};
const ids = (session: SessionPlan) => session.exercises.map((item) => item.catalogId);
const primaryGroups = (sessions: SessionPlan[]) =>
  new Set(sessions.flatMap(ids).flatMap((id) => [...getPoolExercise(id)!.groups].filter(([, role]) => role === 'primary').map(([group]) => group)));

describe('sélection du coach', () => {
  it('ne contient que des exercices du catalogue, sans doublon', () => {
    expect(COACH_POOL).toHaveLength(POOL_SOURCE_SIZE);
    expect(new Set(COACH_POOL.map((item) => item.id)).size).toBe(POOL_SOURCE_SIZE);
  });

  it('n’utilise que du matériel et des zones connus', () => {
    for (const item of COACH_POOL) {
      item.gear.forEach((gear) => expect(ALL_GEAR).toContain(gear));
      item.stress.forEach((area) => expect(BODY_AREAS).toContain(area));
    }
    expect(GEAR_GROUPS.flatMap((group) => group.gear).sort()).toEqual([...ALL_GEAR].sort());
  });

  it('déclare le matériel principal indiqué par le catalogue', () => {
    const expected: Partial<Record<string, Gear>> = { dumbbell: 'dumbbell', barbell: 'barbell', ezBar: 'ezBar', kettlebell: 'kettlebell', cable: 'cable', band: 'band', swissBall: 'swissBall' };
    for (const { id, exercise, gear } of COACH_POOL) {
      const main = expected[exercise.equipment];
      if (main) expect([id, gear.includes(main)]).toEqual([id, true]);
      if (exercise.equipment === 'machine') expect([id, gear.length > 0]).toEqual([id, true]);
    }
  });
});

describe('contraintes, sur un large balayage', () => {
  const levels: ExerciseLevel[] = ['beginner', 'intermediate', 'expert'];
  const objectives: TrainingObjective[] = ['muscle', 'strength', 'maintenance'];
  const gears: Gear[][] = [...GEAR_PRESETS.map((preset) => preset.gear), ['band'], ['barbell'], ['pullupBar', 'dumbbell'], ['kettlebell', 'swissBall'], ['cable', 'legPress']];
  const focuses: Focus[] = ['auto', 'full', 'upper', 'lower', 'push', 'pull'];
  const history = [2, 5, 9, 12, 16].flatMap((day) => [BENCH, ROW, SQUAT, 'Pushups', 'Dumbbell_Bench_Press'].flatMap((id) => makeSets(3, id, day)));

  it('respecte toujours matériel, temps, gênes et exercices à éviter', () => {
    let checked = 0;
    let index = 0;
    for (const gear of gears) for (const level of levels) for (const objective of objectives) for (const minutes of [15, 20, 30, 45, 60, 90]) {
      index += 1;
      const request = makeRequest({
        gear, level, objective, minutes, seed: index % 4, daysPerWeek: 1 + (index % 6),
        discomforts: index % 3 === 0 ? [BODY_AREAS[index % BODY_AREAS.length]] : [],
        avoidedIds: index % 2 === 0 ? [SQUAT, 'Pushups', 'Dumbbell_Bench_Press'] : [],
        priorityGroups: index % 5 === 0 ? [MUSCLE_GROUP_IDS[index % MUSCLE_GROUP_IDS.length]] : [],
        maxLoads: index % 2 === 0 ? { dumbbell: 12, barbell: 40 } : {},
        setLogs: index % 2 === 0 ? history : [],
      });
      const sessions = [...generateProgram(request, 4).sessions, generateSession(request, focuses[index % focuses.length]).session];
      for (const session of sessions) {
        if (session.exercises.length === 0) continue;
        expect({ gear, minutes, issues: validateSession(session, request) }).toEqual({ gear, minutes, issues: [] });
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('propose une séance même sans matériel et en 15 minutes', () => {
    expect(generateSession(makeRequest({ gear: [], minutes: 15 })).session.exercises.length).toBeGreaterThan(0);
  });

  it('n’impose pas de banc à qui n’a que des haltères', () => {
    const { sessions } = generateProgram(makeRequest({ gear: ['dumbbell'] }), 4);
    expect(sessions.flatMap(ids)).not.toContain('Dumbbell_Bench_Press');
    expect(primaryGroups(sessions).has('chest')).toBe(true);
  });

  it('dit quand un muscle ne peut pas être travaillé', () => {
    expect(generateProgram(makeRequest({ gear: [] }), 4).notes.join()).toContain('Aucun exercice possible');
  });

  it('écarte les zones gênées et oriente vers un professionnel, sans diagnostic', () => {
    const { sessions, notes } = generateProgram(makeRequest({ discomforts: ['knee'] }), 4);
    expect(sessions.flatMap(ids).filter((id) => getPoolExercise(id)!.stress.has('knee'))).toEqual([]);
    expect(notes.join()).toContain('consultez un médecin ou un kinésithérapeute');
  });

  it('n’impose pas de tractions à un débutant, sauf s’il en fait déjà', () => {
    const base = { level: 'beginner' as const, gear: ['pullupBar'] as Gear[] };
    expect(generateProgram(makeRequest(base), 4).sessions.flatMap(ids)).not.toContain('Pullups');
    const setLogs = makeSets(3, 'Pullups', 5, { reps: 5, weightKg: 0, bodyweight: true });
    expect(generateProgram(makeRequest({ ...base, setLogs }), 4).sessions.flatMap(ids)).toContain('Pullups');
  });
});

describe('choix des muscles', () => {
  it('couvre tous les muscles ayant un minimum sur une semaine en salle', () => {
    const { sessions } = generateProgram(makeRequest(), 6);
    expect(sessions).toHaveLength(4);
    const covered = primaryGroups(sessions);
    for (const group of ['chest', 'back', 'quadriceps', 'hamstrings', 'glutes', 'biceps', 'triceps', 'abdominals'] as MuscleGroup[]) {
      expect([group, covered.has(group)]).toEqual([group, true]);
    }
  });

  it('laisse au repos les muscles travaillés hier, et le dit', () => {
    const setLogs = [...makeSets(5, BENCH, 1), ...makeSets(4, SQUAT, 1)];
    const { session, notes } = generateSession(makeRequest({ setLogs }));
    const trained = primaryGroups([session]);
    expect(trained.has('chest')).toBe(false);
    expect(trained.has('quadriceps')).toBe(false);
    expect(notes.join()).toContain('Laissés au repos');
    const later = [...makeSets(5, BENCH, 3), ...makeSets(4, SQUAT, 3)];
    expect(primaryGroups([generateSession(makeRequest({ setLogs: later })).session]).has('chest')).toBe(true);
  });

  it('respecte un choix explicite même en récupération, avec moins de volume', () => {
    const chestSets = (setLogs: SetLog[]) =>
      generateSession(makeRequest({ setLogs }), 'push').session.exercises
        .filter(({ catalogId }) => getPoolExercise(catalogId)!.groups.get('chest') === 'primary')
        .reduce((sum, item) => sum + item.prescription.sets, 0);
    expect(chestSets(makeSets(5, BENCH, 1))).toBeGreaterThan(0);
    expect(chestSets(makeSets(5, BENCH, 1))).toBeLessThan(chestSets([]));
  });

  it('comble les lacunes des 4 dernières semaines', () => {
    const setLogs = [3, 7, 10, 14, 17, 21, 24].flatMap((day) => [...makeSets(6, BENCH, day), ...makeSets(6, ROW, day)]);
    const { session, notes } = generateSession(makeRequest({ setLogs, minutes: 30 }));
    expect(primaryGroups([session]).has('quadriceps')).toBe(true);
    expect(notes.join()).toContain('en retard');
  });

  it('donne plus de séries aux muscles prioritaires', () => {
    const calfSets = (priorityGroups: MuscleGroup[]) =>
      generateProgram(makeRequest({ priorityGroups }), 4).sessions.flatMap((session) => session.exercises)
        .filter(({ slot }) => slot === 'calves').reduce((sum, item) => sum + item.prescription.sets, 0);
    expect(calfSets(['calves'])).toBeGreaterThan(calfSets([]));
  });

  it('conseille le repos quand tout a travaillé la veille', () => {
    const everything = [BENCH, ROW, SQUAT, 'Romanian_Deadlift', 'Barbell_Hip_Thrust', 'Barbell_Curl', 'Triceps_Pushdown', 'Standing_Military_Press', 'Cable_Crunch', 'Standing_Calf_Raises'];
    const { session, notes } = generateSession(makeRequest({ setLogs: everything.flatMap((id) => makeSets(4, id, 1)) }));
    expect(notes.join()).toContain('jour de repos');
    expect(session.exercises.length).toBeGreaterThan(0);
  });

  it('est reproductible, et change quand on régénère', () => {
    const program = (seed: number) => JSON.stringify(generateProgram(makeRequest({ seed }), 4).sessions.map(ids));
    expect(program(1)).toBe(program(1));
    expect(new Set([0, 1, 2, 3].map(program)).size).toBeGreaterThan(2);
  });
});

describe('modifications d’une séance', () => {
  const request = makeRequest();
  const { session } = generateSession(request, 'full');

  it('raccourcit en gardant l’essentiel', () => {
    const short = shortenSession(session, 30);
    expect(estimateMinutes(short)).toBeLessThanOrEqual(30);
    expect(short.exercises.length).toBeGreaterThan(0);
    const kept = Math.max(...short.exercises.map((item) => item.rank));
    const dropped = session.exercises.filter((item) => !ids(short).includes(item.catalogId));
    dropped.forEach((item) => expect(item.rank).toBeGreaterThan(kept));
  });

  it('remplace par un exercice du même muscle, valide et absent de la séance', () => {
    for (const { catalogId } of session.exercises) {
      const options = listReplacements(session, catalogId, request);
      expect(options.length).toBeGreaterThan(0);
      for (const option of options) {
        expect(ids(session)).not.toContain(option.id);
        expect(validateSession(replaceExercise(session, catalogId, option.id, request)!, request)).toEqual([]);
      }
    }
  });

  it('rejette une séance incohérente, d’où qu’elle vienne', () => {
    const [first] = session.exercises;
    const check = (exercises: SessionPlan['exercises'], changes: Partial<CoachRequest> = {}) =>
      validateSession({ ...session, exercises }, { ...request, ...changes }).join();
    expect(check([{ ...first, catalogId: 'exercice-inventé' }])).toContain('inconnu');
    expect(check([first, first])).toContain('en double');
    expect(check([first], { gear: [] })).toContain('matériel absent');
    expect(check([{ ...first, prescription: { ...first.prescription, sets: 40 } }])).toContain('hors limites');
    expect(check([])).toContain('vide');
    expect(validateSession({ ...session, maxMinutes: 10 }, request).join()).toContain('durée dépassée');
  });
});

describe('charge suggérée', () => {
  const prescription = { sets: 3, repMin: 6, repMax: 10, rir: 2, restSeconds: 120 };
  const suggest = (setLogs: SetLog[], id = BENCH, options = {}) => suggestLoad(setLogs, id, prescription, { todayKey: TODAY, ...options });

  it('part de l’historique et tient compte du RIR', () => {
    expect(suggest(makeSets(3, BENCH, 3, { rir: 2 }))).toEqual({ kind: 'weight', weightKg: 80, repMin: 6, repMax: 10, isCapped: false });
    // Sans RIR noté, hypothèse prudente : la série était à l'échec.
    expect(suggest(makeSets(3, BENCH, 3))).toMatchObject({ weightKg: 75 });
  });

  it('ne monte jamais de plus d’un palier', () => {
    expect(suggest(makeSets(3, BENCH, 3, { reps: 15, rir: 5 }))).toMatchObject({ weightKg: 82.5 });
  });

  it('ignore échauffements, autres exercices et historique trop ancien', () => {
    expect(suggest([...makeSets(1, BENCH, 3, { isWarmup: true }), ...makeSets(1, SQUAT, 3), ...makeSets(1, BENCH, 200)]).kind).toBe('unknown');
  });

  it('allège après une coupure et en semaine légère', () => {
    expect(suggest(makeSets(3, BENCH, 40, { rir: 2 }))).toMatchObject({ weightKg: 70 });
    expect(suggest(makeSets(3, BENCH, 3, { rir: 2 }), BENCH, { loadFactor: 0.9 })).toMatchObject({ weightKg: 70 });
  });

  it('respecte la charge maximale disponible en augmentant les répétitions', () => {
    const result = suggest(makeSets(3, BENCH, 3, { rir: 2 }), BENCH, { maxLoads: { barbell: 60 } });
    expect(result).toMatchObject({ kind: 'weight', weightKg: 60, isCapped: true });
    expect(result.repMax).toBeGreaterThan(10);
  });

  it('adapte les répétitions au poids du corps', () => {
    expect(suggest(makeSets(3, 'Pullups', 3, { reps: 5, weightKg: 0, bodyweight: true }), 'Pullups')).toEqual({ kind: 'bodyweight', repMin: 1, repMax: 4 });
    expect(suggest(makeSets(3, 'Pushups', 3, { reps: 20, weightKg: 0, bodyweight: true }), 'Pushups')).toEqual({ kind: 'bodyweight', repMin: 15, repMax: 19 });
    expect(suggest([], 'Pushups').kind).toBe('bodyweight');
  });
});

describe('progression sur plusieurs semaines', () => {
  it('finit chaque bloc par une semaine légère', () => {
    expect(buildWeeks(8, 'intermediate').map((week) => week.isDeload ?? false)).toEqual([false, false, false, true, false, false, false, true]);
    expect(buildWeeks(6, 'beginner').map((week) => week.isDeload ?? false)).toEqual([false, false, false, false, false, true]);
  });

  it('retrouve la semaine en cours', () => {
    const plan = { startDateKey: '2026-12-08', weeks: buildWeeks(4, 'intermediate') };
    expect(getCurrentWeek(plan, '2026-12-08')?.number).toBe(1);
    expect(getCurrentWeek(plan, '2026-12-14')?.number).toBe(1);
    expect(getCurrentWeek(plan, '2026-12-15')?.number).toBe(2);
    expect(getCurrentWeek(plan, '2027-01-05')).toMatchObject({ number: 4, isFinished: true });
    expect(getCurrentWeek(undefined, TODAY)).toBeUndefined();
  });

  it('applique la semaine à la prescription', () => {
    const [first, , , deload] = buildWeeks(4, 'intermediate');
    const base = { sets: 4, repMin: 6, repMax: 10, rir: 2, restSeconds: 120 };
    expect(applyWeek(base, first)).toMatchObject({ sets: 4, rir: 3 });
    expect(applyWeek(base, deload)).toMatchObject({ sets: 2, rir: 4 });
    expect(applyWeek(base, undefined)).toBe(base);
  });
});

describe('priorités', () => {
  it('explique pourquoi une priorité n’est pas dans la séance', () => {
    const setLogs = makeSets(20, 'Side_Lateral_Raise', 3, { weightKg: 10, reps: 12 });
    const { session, notes } = generateSession(makeRequest({ setLogs, priorityGroups: ['shoulders'] }));
    expect(primaryGroups([session]).has('shoulders')).toBe(false);
    expect(notes.join(' ')).toMatch(/Priorités déjà assez travaillées.*épaules/);
  });

  it('place une priorité qui manque de volume', () => {
    const { session } = generateSession(makeRequest({ priorityGroups: ['shoulders'] }));
    expect(primaryGroups([session]).has('shoulders')).toBe(true);
  });
});
