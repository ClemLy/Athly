jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  listSavedWorkouts, saveWorkout, updateSavedWorkout, removeSavedWorkout, clearSavedWorkouts, instantiateSavedWorkout,
} from '../savedWorkouts.service';

const squat = { name: 'Squat', notes: 'dur', groupId: 'g1', sets: [{ reps: 8, weight: 80, completed: true }] };

beforeEach(() => AsyncStorage.clear());

it('enregistre un modèle sans les charges ni les séries faites', async () => {
  const saved = await saveWorkout({ name: '  Jambes  ', exercises: [squat] });
  expect(saved).toMatchObject({ name: 'Jambes', description: '', isManual: false, warmup: null });
  expect(saved.exercises[0]).toMatchObject({ notes: '', groupId: null, sets: [{ reps: 8, weight: 0, completed: false }] });
  expect(await listSavedWorkouts()).toEqual([saved]);
});

it('donne quatre séries à un exercice qui n\'en a pas', async () => {
  const saved = await saveWorkout({ exercises: [{ name: 'Squat' }] });
  expect(saved.name).toBe('Séance');
  expect(saved.exercises[0].sets).toHaveLength(4);
});

it('refuse une séance sans exercice', async () => {
  await expect(saveWorkout({ name: 'Vide' })).rejects.toThrow('au moins un exercice');
  expect(await listSavedWorkouts()).toEqual([]);
});

it('ne modifie que les champs donnés', async () => {
  const saved = await saveWorkout({ name: 'Jambes', description: 'Lundi', exercises: [squat] });
  const updated = await updateSavedWorkout(saved.id, { name: ' Jambes B ' });
  expect(updated).toMatchObject({ id: saved.id, name: 'Jambes B', description: 'Lundi', exercises: saved.exercises });
  await expect(updateSavedWorkout('inconnu', {})).rejects.toThrow('introuvable');
});

it('supprime une séance, puis toutes', async () => {
  const a = await saveWorkout({ name: 'A', exercises: [squat] });
  const b = await saveWorkout({ name: 'B', exercises: [squat] });
  await removeSavedWorkout(a.id);
  expect((await listSavedWorkouts()).map((w) => w.id)).toEqual([b.id]);
  await clearSavedWorkouts();
  expect(await listSavedWorkouts()).toEqual([]);
});

it('lance une séance neuve depuis un modèle', () => {
  expect(instantiateSavedWorkout({ name: 'A', exercises: [squat] })).toMatchObject({
    name: 'A', status: 'in_progress', durationSeconds: 0, warmupPlan: [], exercises: [{ sets: [{ weight: 0, completed: false }] }],
  });
  expect(instantiateSavedWorkout(null)).toBeNull();
});
