jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mockGet = jest.fn();
jest.mock('../../api/api', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), post: async () => ({ data: {} }) } }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { addLog, addRitualLog, addBonusXpLog, addQuestRewards, removeLog, listLogs, logsCloud, totalSyncableXP, xpToLevel } from '../stats.service';
import { maintainHistory, planRecovery, ACCOUNT_XP_ID } from '../historyRecovery.service';
import { mergeRemote } from '../cloudCollection';
import { readFloorState, writeFloorState } from '../xpFloor.service';

// Compte de #221 : XP acquise avant la sauvegarde, séances passées toutes à 0 XP.
const FLOOR = 100;
const session = (id, date, xpEarned) => ({ id, date, name: 'Séance', xpEarned, exercises: [], setsCompleted: 1 });
const past = () => [session('a', '2026-12-18T18:00:00.000Z', 0), session('b', '2026-12-20T18:00:00.000Z', 0)];
const total = async () => totalSyncableXP(await listLogs());

beforeEach(async () => {
  await AsyncStorage.clear();
  mockGet.mockReset();
  await writeFloorState({ done: true, xpFloor: FLOOR, xpFloorAt: null });
  await logsCloud.writeLocal(planRecovery(past(), null, FLOOR));
});

describe("gain annoncé, niveau et historique (#221)", () => {
  it("la séance ajoute son gain, tout de suite et après la synchronisation", async () => {
    const saved = await addLog(session('c', '2026-12-22T14:00:00.000Z', 52));
    expect(saved.xpEarned).toBe(52);                                             // écran de fin
    expect((await listLogs()).find((l) => l.id === 'c').xpEarned).toBe(52);      // historique
    expect(await total()).toBe(FLOOR + 52);                                      // XP du compte
    expect(xpToLevel(await total()).level).toBe(1);                              // niveau

    await maintainHistory({ xpFloor: FLOOR });
    await maintainHistory({ xpFloor: FLOOR });
    expect(await total()).toBe(FLOOR + 52);
    expect(xpToLevel(await total()).level).toBe(1);
  });

  it("rituel et bonus s'ajoutent aussi", async () => {
    await addRitualLog('r', 'Rituel', 300, 20);
    await addBonusXpLog('Bonus', 30);
    await maintainHistory({ xpFloor: FLOOR });
    expect(await total()).toBe(FLOOR + 50);
  });

  it("nouvel appareil : même XP après restauration", async () => {
    await addLog(session('c', '2026-12-22T14:00:00.000Z', 52));
    const remote = (await listLogs()).map((l) => ({ id: l.id, data: l, deleted: false }));
    const { items } = mergeRemote([], remote, {}, (l) => l.date);
    expect(totalSyncableXP(planRecovery(items, [], FLOOR))).toBe(FLOOR + 52);
  });

  it("la même séance reconstruite par le serveur n'est pas comptée en plus", async () => {
    await addLog({ ...session('c', '2026-12-22T14:00:00.000Z', 52), serverWorkoutId: 'w1' });
    const restored = { ...session('log-srv-w1', '2026-12-22T14:00:00.000Z', 40), serverWorkoutId: 'w1' };
    const out = planRecovery([...(await listLogs()), restored], null, FLOOR);
    expect(totalSyncableXP(out)).toBe(FLOOR + 52);
  });

  it("limite du jour : la troisième séance n'ajoute rien", async () => {
    for (const id of ['c', 'd', 'e']) await addLog(session(id, '2026-12-22T14:00:00.000Z', 10));
    expect((await listLogs()).find((l) => l.id === 'e').xpEarned).toBe(0);
    expect(await total()).toBe(FLOOR + 20);
  });

  it("supprimer une nouvelle séance retire son gain, supprimer une séance couverte ne change rien", async () => {
    await logsCloud.writeLocal(planRecovery([session('old', '2026-12-10T18:00:00.000Z', 30)], null, FLOOR));
    await addLog(session('c', '2026-12-22T14:00:00.000Z', 52));
    await removeLog('old');
    expect(await total()).toBe(FLOOR + 52);
    await removeLog('c');
    expect(await total()).toBe(FLOOR);
  });
});

describe('récompenses de quêtes (#224)', () => {
  const DAY = '2026-12-22';
  const quest = (id, xp = 500) => ({ id, xp });

  it("à la deuxième séance du jour et après, la quête rapporte son XP", async () => {
    for (const id of ['c', 'd', 'e']) await addLog(session(id, `${DAY}T14:00:00.000Z`, 10));
    const added = await addQuestRewards(DAY, [quest('vol_800')]);
    expect(added.map((l) => l.xpEarned)).toEqual([500]);
    expect(await total()).toBe(FLOOR + 20 + 500);
  });

  it("une récompense de quête ne prend pas la place d'une séance", async () => {
    await addQuestRewards(DAY, [quest('vol_800'), quest('dur_30'), quest('any_pr'), quest('bonus', 1000)]);
    expect((await addLog(session('c', `${DAY}T14:00:00.000Z`, 10))).xpEarned).toBe(10);
    expect(await total()).toBe(FLOOR + 2510);
  });

  it('une seule récompense par quête et par jour', async () => {
    await addQuestRewards(DAY, [quest('vol_800')]);
    const again = await addQuestRewards(DAY, [quest('vol_800'), quest('dur_30')]);
    expect(again.map((l) => l.id)).toEqual([`quest-${DAY}-dur_30`]);
    expect(await addQuestRewards(DAY, [quest('dur_30')])).toEqual([]);
    expect(await total()).toBe(FLOOR + 1000);
    expect(await addQuestRewards('2026-12-23', [quest('vol_800')])).toHaveLength(1);
  });

  it('la même quête validée sur deux appareils ne compte qu\'une fois après fusion', async () => {
    await addQuestRewards(DAY, [quest('vol_800')]);
    const local = await listLogs();
    const other = { ...local.find((l) => l.type === 'quest_reward'), date: `${DAY}T09:00:00.000Z` };
    const { items } = mergeRemote(local, [{ id: other.id, data: other, deleted: false }], {}, (l) => l.date);
    expect(items.filter((l) => l.type === 'quest_reward')).toHaveLength(1);
  });
});

describe("copie du plancher gardée sur l'appareil", () => {
  it('suit la valeur renvoyée avec la sauvegarde', async () => {
    await maintainHistory({ xpFloor: 80, xpFloorAt: '2026-12-01T00:00:00.000Z' });
    expect(await readFloorState()).toEqual({ done: true, xpFloor: 80, xpFloorAt: '2026-12-01T00:00:00.000Z' });
    expect((await listLogs()).find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(80);
  });

  it("reste utilisée si le serveur ne la renvoie pas", async () => {
    await maintainHistory({});
    expect((await readFloorState()).xpFloor).toBe(FLOOR);
    expect(await total()).toBe(FLOOR);
  });

  it("première récupération : le plancher et sa date viennent du serveur", async () => {
    await AsyncStorage.clear();
    mockGet.mockResolvedValue({ data: { workouts: [], xpFloor: 70, xpFloorAt: '2026-12-01T00:00:00.000Z' } });
    await maintainHistory();
    expect(await total()).toBe(70);
    expect(await readFloorState()).toEqual({ done: true, xpFloor: 70, xpFloorAt: '2026-12-01T00:00:00.000Z' });
  });
});
