import type { Exercise, Program, SetLog } from '../../../models';
import { addDaysToDateKey, parseLocalDateKey } from '../../../utils/nutritionDate';
import { buildWeeks } from '../progression';
import { getTodayPlan } from '../today';
import { toProgram, toSeance } from '../toProgram';

const TODAY = '2026-12-22';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const prescription = { sets: 3, repMin: 6, repMax: 10, rir: 2, restSeconds: 120 };
const exercise: Exercise = { id: 'e', name: 'Développé couché', catalogId: BENCH, prescription };

const makeSet = (daysAgo: number, weightKg: number): SetLog => {
  const date = parseLocalDateKey(addDaysToDateKey(TODAY, -daysAgo));
  date.setHours(12);
  return {
    id: `${daysAgo}-${weightKg}`, programId: 'p', seanceId: 's', exerciseId: 'e', programName: 'P', seanceName: 'S',
    exerciseName: 'Développé couché', catalogId: BENCH, reps: 8, weightKg, rir: 2, date: date.toISOString(),
  };
};
const makeProgram = (weeksAgo: number): Program => ({
  id: 'p', name: 'P', seances: [],
  plan: { startDateKey: addDaysToDateKey(TODAY, -7 * weeksAgo), weeks: buildWeeks(4, 'intermediate') },
});

describe('consigne du jour', () => {
  it('n’affiche rien pour un exercice ajouté à la main', () => {
    expect(getTodayPlan(undefined, { id: 'e', name: 'X' }, [], TODAY)).toBeUndefined();
  });

  it('ne change pas pendant la séance', () => {
    const before = getTodayPlan(undefined, exercise, [makeSet(3, 80)], TODAY);
    const during = getTodayPlan(undefined, exercise, [makeSet(3, 80), makeSet(0, 100)], TODAY);
    expect(before?.suggestion.kind).toBe('weight');
    expect(during).toEqual(before);
  });

  it('garde une charge conseillée quand toutes les séries sont longues', () => {
    const logs = [3, 6, 9].map((daysAgo) => ({ ...makeSet(daysAgo, 50), reps: 20 }));
    const plan = getTodayPlan(undefined, exercise, logs, TODAY, { barbell: 50 })!;
    expect(plan.suggestion).toMatchObject({ kind: 'weight', weightKg: 50, isCapped: true });
    expect(plan.prescription.repMax).toBeGreaterThan(15);
    expect(plan.prescription.repMax).toBeLessThanOrEqual(22);
  });

  it('allège la dernière semaine du programme', () => {
    const first = getTodayPlan(makeProgram(0), exercise, [makeSet(3, 80)], TODAY)!;
    const last = getTodayPlan(makeProgram(3), exercise, [makeSet(3, 80)], TODAY)!;
    expect(last.prescription.sets).toBeLessThan(first.prescription.sets);
    if (first.suggestion.kind !== 'weight' || last.suggestion.kind !== 'weight') throw new Error('charge attendue');
    expect(last.suggestion.weightKg).toBeLessThan(first.suggestion.weightKg);
  });
});

describe('enregistrement', () => {
  const session = { name: 'Haut du corps', maxMinutes: 60, exercises: [{ catalogId: BENCH, slot: 'horizontalPush' as const, prescription, rank: 0 }] };

  it('garde les consignes et relie chaque exercice au catalogue', () => {
    const [saved] = toSeance(session, 'x', new Date()).exercises;
    expect(saved).toMatchObject({ catalogId: BENCH, prescription });
  });

  it('crée un programme daté avec des identifiants uniques', () => {
    const program = toProgram({ sessions: [session, session], weeks: buildWeeks(4, 'beginner'), notes: [] }, new Date(), TODAY);
    expect(program.plan).toMatchObject({ startDateKey: TODAY });
    expect(program.plan?.weeks).toHaveLength(4);
    const ids = program.seances.flatMap((seance) => [seance.id, ...seance.exercises.map((item) => item.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
