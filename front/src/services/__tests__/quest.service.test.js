jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { QUEST_TEMPLATES, getTemplateById, loadTodayQuests, saveTodayQuests, checkAndMarkQuests } from '../quest.service';

const passes = (id, log, prs) => getTemplateById(id).check(log, prs);
const at = (h) => ({ date: new Date(2026, 6, 15, h).toISOString() });

beforeEach(() => AsyncStorage.clear());

it.each([
  ['vol_800', { totalVolume: 800 }, { totalVolume: 799 }],
  ['vol_1500', { totalVolume: 1500 }, { totalVolume: 1499 }],
  ['vol_2500', { totalVolume: 2500 }, {}],
  ['dur_30', { durationSeconds: 1800 }, { durationSeconds: 1799 }],
  ['dur_45', { durationSeconds: 2700 }, { durationSeconds: 2699 }],
  ['dur_60', { durationSeconds: 3600 }, {}],
  ['sets_12', { totalSets: 12 }, { totalSets: 11, setsCompleted: 12 }],
  ['sets_18', { setsCompleted: 18 }, { setsCompleted: 17 }],
  ['sets_25', { totalSets: 25 }, {}],
  ['mus_2', { muscleDistribution: { dos: 1, bras: 1 } }, { muscleDistribution: { dos: 1 } }],
  ['mus_3', { muscleDistribution: { dos: 1, bras: 1, abdos: 1 } }, {}],
  ['morning', at(8), at(9)],
  ['evening', at(18), at(17)],
  ['pecs', { muscleDistribution: { pectoraux: 1 } }, {}],
  ['back', { muscleDistribution: { dos: 1 } }, {}],
  ['legs', { muscleDistribution: { jambes: 1 } }, {}],
  ['shoulders', { muscleDistribution: { epaules: 1 } }, {}],
  ['any_session', { setsCompleted: 1 }, {}],
  ['speed_run', { durationSeconds: 1500, totalSets: 5 }, { durationSeconds: 1501, totalSets: 5 }],
])('%s', (id, ok, ko) => {
  expect(passes(id, ok)).toBe(true);
  expect(passes(id, ko)).toBe(false);
});

it('any_pr demande un record', () => {
  expect(passes('any_pr', {}, [{ name: 'Squat' }])).toBe(true);
  expect(passes('any_pr', {}, [])).toBe(false);
});

it('tire trois quêtes différentes et les garde toute la journée', async () => {
  const first = await loadTodayQuests();
  const ids = first.quests.map((q) => q.templateId);
  expect(new Set(ids).size).toBe(3);
  ids.forEach((id) => expect(getTemplateById(id)).not.toBeNull());
  await AsyncStorage.clear();
  expect(await loadTodayQuests()).toEqual(first);
});

it('repart à zéro le lendemain ou si la sauvegarde est illisible', async () => {
  const today = await loadTodayQuests();
  await saveTodayQuests({ date: '2020-01-01', quests: [], bonusClaimed: true });
  expect(await loadTodayQuests()).toEqual(today);
  await AsyncStorage.setItem('@athly_daily_quests', '{');
  expect(await loadTodayQuests()).toEqual(today);
});

it('valide chaque quête une fois et donne le bonus une fois', async () => {
  const { date } = await loadTodayQuests();
  await saveTodayQuests({
    date, bonusClaimed: false, quests: ['vol_800', 'dur_30', 'any_pr'].map((templateId) => ({ templateId, completed: false })),
  });
  const log = { totalVolume: 900, durationSeconds: 1800 };
  expect(await checkAndMarkQuests({})).toEqual({ completedIds: [], bonusUnlocked: false, day: date });
  expect(await checkAndMarkQuests(log)).toEqual({ completedIds: ['vol_800', 'dur_30'], bonusUnlocked: false, day: date });
  expect(await checkAndMarkQuests(log, [{}])).toEqual({ completedIds: ['any_pr'], bonusUnlocked: true, day: date });
  expect(await checkAndMarkQuests(log, [{}])).toEqual({ completedIds: [], bonusUnlocked: false, day: date });
});

it('chaque modèle a un identifiant unique', () => {
  expect(new Set(QUEST_TEMPLATES.map((t) => t.id)).size).toBe(QUEST_TEMPLATES.length);
  expect(getTemplateById('inconnu')).toBeNull();
});
