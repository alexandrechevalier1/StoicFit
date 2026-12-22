import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SetLog } from '../../models';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const KEY = '@stoicfit/workout-storage';
const log = (id: string, exerciseId: string, exerciseName: string) =>
  ({ id, exerciseId, exerciseName, programId: 'p', seanceId: 's', programName: 'P', seanceName: 'S', reps: 5, weightKg: 50, date: '2026-05-04T10:00:00.000Z' }) as SetLog;
const v2 = JSON.stringify({
  schemaVersion: 2,
  programs: [{ id: 'p', name: 'P', seances: [{ id: 's', name: 'S', date: '', exercises: [
    { id: 'e1', name: 'Squat barre' }, { id: 'e2', name: 'Ma machine' },
  ] }] }],
  setLogs: [log('1', 'e1', 'Squat barre'), log('2', 'e2', 'Ma machine'), log('3', 'ancien', 'ma machine')],
});

function loadStore() {
  let store!: typeof import('../programStore').useProgramStore;
  jest.isolateModules(() => {
    store = require('../programStore').useProgramStore;
  });
  return store;
}

const stored = async () => JSON.parse((await AsyncStorage.getItem(KEY)) as string);
const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEY, v2);
});

it('garde une copie exacte de l’ancien format avant de migrer', async () => {
  const store = loadStore();
  await store.getState().initialize();
  const backups = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('@stoicfit/backup/workout-storage/v2-'));
  expect(backups).toHaveLength(1);
  expect(await AsyncStorage.getItem(backups[0])).toBe(v2);
  expect((await stored()).schemaVersion).toBe(3);
  expect((await stored()).setLogs).toHaveLength(3);
});

it('n’écrase rien si la copie de secours échoue', async () => {
  const store = loadStore();
  // Seule la copie échoue : une écriture ultérieure réussirait, elle doit donc être bloquée par le store.
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disque plein'));
  await store.getState().initialize();
  store.getState().removeSet('1');
  await flush();
  expect(await AsyncStorage.getItem(KEY)).toBe(v2);
  expect(store.getState().error).toContain('disque plein');
});

it('recopie le lien du catalogue dans une nouvelle série', async () => {
  const store = loadStore();
  await store.getState().initialize();
  store.getState().addSet('p', 's', 'e1', { id: 'n', reps: 5, weightKg: 60, date: '2026-06-01T10:00:00.000Z' });
  expect(store.getState().setLogs.find((l) => l.id === 'n')?.catalogId).toBe('Barbell_Squat');
});

it('rattache par nom les modèles et l’historique, sans toucher aux autres', async () => {
  const store = loadStore();
  await store.getState().initialize();
  store.getState().linkExercisesByName('Ma machine', 'Leg_Press');
  expect(store.getState().setLogs.map((l) => l.catalogId)).toEqual(['Barbell_Squat', 'Leg_Press', 'Leg_Press']);
  expect(store.getState().programs[0].seances[0].exercises.map((e) => e.catalogId)).toEqual(['Barbell_Squat', 'Leg_Press']);
  expect(store.getState().setLogs.map((l) => l.exerciseName)).toEqual(['Squat barre', 'Ma machine', 'ma machine']);
});

it('rattache un seul exercice et ses séries', async () => {
  const store = loadStore();
  await store.getState().initialize();
  store.getState().linkExercise('e2', 'Hack_Squat');
  expect(store.getState().setLogs.map((l) => l.catalogId)).toEqual(['Barbell_Squat', 'Hack_Squat', undefined]);
});
