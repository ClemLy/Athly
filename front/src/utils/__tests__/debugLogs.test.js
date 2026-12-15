jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEBUG_LOG_NAMES, isDebugLog, withoutDebugLogs } from '../debugLogs';
import {
  debugAddXP, debugAddSessions, debugSimulateReps, debugSetStreak,
  listLogs, totalCumulativeXP, totalSyncableXP,
} from '../../services/stats.service';

const real = { id: 'log-a', name: 'Séance Push', date: '2026-10-01T10:00:00.000Z', xpEarned: 120 };

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('isDebugLog', () => {
  it.each(DEBUG_LOG_NAMES)('reconnaît le libellé exact %s', (name) => {
    expect(isDebugLog({ id: 'x', name })).toBe(true);
  });

  it('reconnaît le champ debug, quel que soit le libellé', () => {
    expect(isDebugLog({ id: 'x', name: 'Séance', debug: true })).toBe(true);
  });

  it("n'utilise pas de recherche de sous-chaîne", () => {
    expect(isDebugLog({ id: 'x', name: 'Séance [DEBUG:XP] du matin' })).toBe(false);
    expect(isDebugLog({ id: 'x', name: '[DEBUG:AUTRE]' })).toBe(false);
    expect(isDebugLog(real)).toBe(false);
    expect(isDebugLog(null)).toBe(false);
  });
});

describe('withoutDebugLogs', () => {
  it('retire les entrées de test et garde les vraies séances', () => {
    const list = [real, { id: 'd', name: '[DEBUG:SESSION]' }, { id: 'e', name: 'x', debug: true }];
    expect(withoutDebugLogs(list)).toEqual([real]);
  });

  it('renvoie une liste vide pour une valeur invalide', () => {
    expect(withoutDebugLogs(undefined)).toEqual([]);
  });
});

describe("entrées créées par les outils de test", () => {
  it("chaque outil marque ses entrées, et l'XP envoyée au serveur les exclut", async () => {
    await debugAddXP(500);
    await debugAddSessions(2);
    await debugSimulateReps(200);
    await debugSetStreak(2);
    const all = await listLogs();
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(isDebugLog)).toBe(true);
    expect(all.every((l) => l.debug === true)).toBe(true);
    expect(new Set(all.map((l) => l.name))).toEqual(new Set(DEBUG_LOG_NAMES));

    const mixed = [real, ...all];
    expect(totalCumulativeXP(mixed)).toBeGreaterThan(120);
    expect(totalSyncableXP(mixed)).toBe(120);
  });
});
