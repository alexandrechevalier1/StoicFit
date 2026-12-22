import type { Program, SetLog } from '../../models';
import { CURRENT_SCHEMA_VERSION, NewerSchemaError, parseWorkoutPayload } from '../workoutMigrations';

const LEGACY_NAMES: string[] = require('../../domain/__tests__/legacyNames.json');

const makeLog = (changes: Partial<SetLog>): SetLog => ({
  id: 'log', programId: 'p1', seanceId: 's1', exerciseId: 'e1', programName: 'Push', seanceName: 'Lundi',
  exerciseName: 'Développé couché barre', reps: 8, weightKg: 80, date: '2026-05-04T10:00:00.000Z', intensity: 'modere',
  ...changes,
});

const program: Program = {
  id: 'p1', name: 'Push', subtitle: 'Ma note', imageUri: 'file:///p.jpg',
  seances: [{
    id: 's1', name: 'Lundi', date: '2026-05-04', notesByDate: { '2026-05-04': 'épaule raide' },
    exercises: [
      { id: 'e1', name: 'Développé couché barre', subtitle: 'prise serrée', imageUri: 'file:///e.jpg' },
      { id: 'e2', name: 'Machine bleue du fond' },
    ],
  }],
};

const parseV2 = (programs: unknown, setLogs: unknown) =>
  parseWorkoutPayload(JSON.stringify({ schemaVersion: 2, programs, setLogs }));

describe('migration v2 → v3', () => {
  it('ajoute seulement catalogId : tout le reste est identique', () => {
    const logs = [
      makeLog({ id: '1' }),
      makeLog({ id: '2', exerciseId: 'e2', exerciseName: 'Machine bleue du fond', bodyweight: true }),
      makeLog({ id: '3', exerciseId: 'supprime', programId: 'supprime', exerciseName: 'Squat barre' }),
    ];
    const result = parseV2([program], logs);

    expect(result.storedVersion).toBe(2);
    expect(result.setLogs.map((l) => l.catalogId)).toEqual(['Barbell_Bench_Press_-_Medium_Grip', undefined, 'Barbell_Squat']);
    expect(result.programs[0].seances[0].exercises.map((e) => e.catalogId)).toEqual(['Barbell_Bench_Press_-_Medium_Grip', undefined]);

    const withoutLinks = JSON.parse(JSON.stringify(result, (key, value) => (key === 'catalogId' ? undefined : value)));
    expect(withoutLinks).toEqual({ programs: [program], setLogs: logs, storedVersion: 2 });
  });

  it('conserve et rattache l’historique des 67 anciens exercices', () => {
    const logs = LEGACY_NAMES.map((exerciseName, i) => makeLog({ id: String(i), exerciseId: `x${i}`, exerciseName }));
    const result = parseV2([], logs);
    expect(result.setLogs).toHaveLength(67);
    expect(result.setLogs.filter((l) => !l.catalogId).map((l) => l.exerciseName)).toEqual([]);
  });

  it('accepte un programme aux listes absentes', () => {
    expect(() => parseV2([{ id: 'p', name: 'Vide' }, { id: 'q', name: 'Q', seances: [{ id: 's', name: 'S' }] }], [])).not.toThrow();
  });
});

describe('migration v1 → v3', () => {
  it('extrait les séries, ajoute l’ancien historique sans doublon et rattache', () => {
    const result = parseWorkoutPayload(JSON.stringify({
      programs: [{ id: 'p1', name: 'Push', seances: [{ id: 's1', name: 'Lundi', date: '2026-01-05', exercises: [
        { id: 'e1', name: 'Squat barre', sets: [{ id: 'a', reps: 5, weightKg: 100, date: '2026-01-05T10:00:00.000Z' }] },
      ] }] }],
      history: [{ id: 'h', programId: 'p1', seanceId: 's1', programName: 'Push', seanceName: 'Lundi', startedAt: '2026-01-05T10:00:00.000Z', exercises: [
        { exerciseId: 'e1', name: 'Squat barre', sets: [
          { setId: 'a', reps: 5, weightKg: 100, performedAt: '2026-01-05T10:00:00.000Z' },
          { setId: 'b', reps: 3, weightKg: 110, performedAt: '2026-01-06T10:00:00.000Z' },
        ] },
      ] }],
    }));
    expect(result.setLogs.map((l) => [l.id, l.reps, l.weightKg, l.catalogId])).toEqual([
      ['a', 5, 100, 'Barbell_Squat'],
      ['b', 3, 110, 'Barbell_Squat'],
    ]);
  });
});

describe('lecture', () => {
  it('ne retouche pas des données déjà au format courant', () => {
    const logs = [makeLog({ exerciseName: 'Squat barre' })];
    const result = parseWorkoutPayload(JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION, programs: [program], setLogs: logs }));
    expect(result.setLogs).toEqual(logs);
  });

  it('refuse un format plus récent ou illisible', () => {
    expect(() => parseWorkoutPayload('{"schemaVersion":99,"programs":[],"setLogs":[]}')).toThrow(NewerSchemaError);
    expect(() => parseWorkoutPayload('{"schemaVersion":2,"programs":[]}')).toThrow();
    expect(() => parseWorkoutPayload('pas du json')).toThrow();
  });
});
