jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare', expoConfig: { extra: { eas: { projectId: 'projet' } } } },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval', DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
}), { virtual: true });

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as service from '../notificationService';

const N = service.Notifications;
const scheduled = () => N.scheduleNotificationAsync.mock.calls.map(([c]) => c);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  let n = 0;
  N.scheduleNotificationAsync.mockImplementation(async () => { n += 1; return `id-${n}`; });
});

describe('jeton push', () => {
  it('demande la permission si besoin', async () => {
    N.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    N.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
    N.getExpoPushTokenAsync.mockResolvedValue({ data: 'jeton-push' });
    expect(await service.getExpoPushToken()).toBe('jeton-push');
    expect(N.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'projet' });
  });

  it('vaut null si la permission est refusée ou si l\'appel échoue', async () => {
    N.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    N.requestPermissionsAsync.mockResolvedValue({ status: 'denied' });
    expect(await service.getExpoPushToken()).toBeNull();
    N.getPermissionsAsync.mockRejectedValueOnce(new Error('indisponible'));
    expect(await service.getExpoPushToken()).toBeNull();
    expect(await service.requestNotificationPermissions()).toBe(false);
  });
});

describe('rappels quotidiens', () => {
  it('planifie un rappel par jour, tous dans le futur, sans répéter un titre deux jours de suite', async () => {
    const random = jest.spyOn(Math, 'random');
    let seed = 1;
    random.mockImplementation(() => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
    const ids = await service.scheduleDailyReminder(18, 0, 10);
    random.mockRestore();
    expect(ids).toHaveLength(10);
    const calls = scheduled();
    calls.forEach((c, i) => {
      expect(c.trigger.date.getTime()).toBeGreaterThan(Date.now());
      expect(c.trigger.date.getHours()).toBe(18);
      if (i) expect(c.content.title).not.toBe(calls[i - 1].content.title);
    });
  });

  it('annule les anciens rappels avant d\'en créer', async () => {
    await service.scheduleDailyReminder(18, 0, 2);
    await service.scheduleDailyReminder(19, 0, 1);
    expect(N.cancelScheduledNotificationAsync.mock.calls.flat()).toEqual(['id-1', 'id-2']);
    await service.cancelDailyReminder();
    expect(await AsyncStorage.getItem('athly:notif:daily_ids:v2')).toBeNull();
  });

  it('ne replanifie que si l\'heure change ou si le stock baisse', async () => {
    await service.ensureDailyRemindersScheduled(18, 0);
    expect(scheduled()).toHaveLength(21);
    await service.ensureDailyRemindersScheduled(18, 0);
    expect(scheduled()).toHaveLength(21);
    await service.ensureDailyRemindersScheduled(20, 30);
    expect(scheduled()).toHaveLength(42);
  });
});

it.each([
  [() => service.notifyBirthday('Léa'), 'birthday', /Léa/],
  [() => service.notifyChestAvailable(), 'chest_available', /récompensé/],
  [() => service.notifyFriendInvite('Léa'), 'friend_invite', /ami/],
  [() => service.notifyShake('Léa'), 'shake', /Bouge/],
])('notification immédiate %#', async (send, type, title) => {
  await send();
  expect(scheduled()[0]).toMatchObject({ trigger: null, content: { data: { type }, title: expect.stringMatching(title) } });
});

it('crée les canaux Android et la notification d\'essai', async () => {
  await service.setupNotificationChannels();
  expect(N.setNotificationChannelAsync).toHaveBeenCalledTimes(4);
  await service.fireTestNotification('orange');
  expect(scheduled()[0]).toMatchObject({ content: { channelId: 'streak-orange' }, trigger: { seconds: 3 } });
});

it('reste sans effet sur le web', async () => {
  let web;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = 'web';
    web = require('../notificationService');
  });
  expect(web.Notifications).toBeNull();
  expect(await web.getExpoPushToken()).toBeNull();
  expect(await web.scheduleDailyReminder()).toBeNull();
  expect(await web.notifyShake('Léa')).toBeNull();
  expect(await web.requestNotificationPermissions()).toBe(false);
});
