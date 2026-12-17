jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import { aggregateGlobal, totalSyncableXP, totalCumulativeXP } from '../stats.service';
import { mergeRemote } from '../cloudCollection';
import { isDebugLog } from '../../utils/debugLogs';
import { planRecovery, logFromServerWorkout, accountXpGain, absorbedXpMessage, RESTORED_PREFIX, ACCOUNT_XP_ID } from '../historyRecovery.service';

const day = (n, h = 18) => new Date(Date.UTC(2026, 8, n, h, 0, 0)).toISOString();
const workout = (id, finishedAt, overrides = {}) => ({
  id, name: 'Séance Push', finishedAt, durationSeconds: 3600, shortSession: false,
  exercises: [{ name: 'Développé couché', targetMuscle: 'Pectoraux', sets: [{ weight: 80, reps: 10, completed: true }] }],
  ...overrides,
});
const log = (id, date, xp = 300, extra = {}) => ({ id, date, name: 'Séance', xpEarned: xp, exercises: [], ...extra });

describe('logFromServerWorkout', () => {
  it("reconstruit une séance lisible par l'app (catalogue, volume, XP)", () => {
    const l = logFromServerWorkout(workout('w1', day(1)));
    expect(l.id).toBe(`${RESTORED_PREFIX}w1`);
    expect(l.exercises[0].targetMuscleGroup).toBe('pectoraux');
    expect(l.totalVolume).toBe(800);
    expect(l.xpEarned).toBeGreaterThan(0);
  });

  it("applique l'anti-triche de durée : courte 0, moins de 15 min divisé par 10", () => {
    expect(logFromServerWorkout(workout('w', day(1), { durationSeconds: 200 })).xpEarned).toBe(0);
    const full = logFromServerWorkout(workout('w', day(1))).xpEarned;
    expect(logFromServerWorkout(workout('w', day(1), { durationSeconds: 600 })).xpEarned).toBe(Math.round(full / 10));
  });
});

describe('planRecovery', () => {
  it("nouveau téléphone vide : toutes les séances du serveur reviennent", () => {
    const out = planRecovery([], [workout('w1', day(1)), workout('w2', day(3))], null);
    expect(out.map((l) => l.id)).toEqual([`${RESTORED_PREFIX}w2`, `${RESTORED_PREFIX}w1`]);
  });

  it("ne reconstruit que ce qui précède l'historique présent (une suppression ne revient pas)", () => {
    const logs = [log('log-a', day(10)), log('log-b', day(12))];
    const out = planRecovery(logs, [workout('old', day(2)), workout('deleted', day(11)), workout('a', day(10, 18))], null);
    const ids = out.map((l) => l.id);
    expect(ids).toContain(`${RESTORED_PREFIX}old`);
    expect(ids).not.toContain(`${RESTORED_PREFIX}deleted`);
    expect(ids).not.toContain(`${RESTORED_PREFIX}a`);
  });

  it('ne recrée jamais deux fois la même séance', () => {
    const once = planRecovery([], [workout('w1', day(1))], null);
    const twice = planRecovery(once, [workout('w1', day(1))], null);
    expect(twice).toHaveLength(1);
  });

  it("retire une séance reconstruite quand la vraie arrive d'un autre appareil", () => {
    const restored = planRecovery([], [workout('w1', day(1))], null);
    const withReal = [...restored, log('log-real', new Date(Date.parse(day(1)) - 60000).toISOString())];
    const out = planRecovery(withReal, null, null);
    expect(out.map((l) => l.id)).toEqual(['log-real']);
  });

  it('respecte le plafond de 2 séances avec XP par jour', () => {
    const out = planRecovery([], [workout('a', day(1, 8)), workout('b', day(1, 12)), workout('c', day(1, 20))], null);
    expect(out.filter((l) => l.xpEarned > 0)).toHaveLength(2);
  });

  it("rend l'XP des quêtes et rituels perdus sous une seule entrée", () => {
    const out = planRecovery([log('log-a', day(10), 1000)], null, 6000);
    const account = out.find((l) => l.id === ACCOUNT_XP_ID);
    expect(account.xpEarned).toBe(5000);
    expect(account.type).toBe('item_bonus');
    expect(out.reduce((s, l) => s + l.xpEarned, 0)).toBe(6000);
  });

  it("n'ajoute rien quand l'historique couvre déjà l'XP du compte", () => {
    expect(planRecovery([log('log-a', day(10), 6000)], null, 6000).find((l) => l.id === ACCOUNT_XP_ID)).toBeUndefined();
    expect(planRecovery([log('log-a', day(10), 9000)], null, 6000).find((l) => l.id === ACCOUNT_XP_ID)).toBeUndefined();
  });

  it("complète aussi un petit écart, sans seuil", () => {
    const out = planRecovery([log('log-a', day(10), 5950)], null, 6000);
    expect(out.find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(50);
    expect(out.reduce((s, l) => s + l.xpEarned, 0)).toBe(6000);
  });

  it("l'XP des entrées des outils de test ne réduit pas le complément", () => {
    const debug = log('log-d', day(11), 900, { name: '[DEBUG:XP]', debug: true });
    const out = planRecovery([log('log-a', day(10), 1000), debug], null, 6000);
    expect(out.find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(5000);
  });

  it("l'entrée de complément n'ajoute ni séance, ni série, ni volume", () => {
    const real = log('log-a', day(10), 1000, { setsCompleted: 4, totalSets: 4, totalVolume: 3200 });
    const out = planRecovery([real], null, 6000);
    const account = out.find((l) => l.id === ACCOUNT_XP_ID);
    expect(account.type).toBe('item_bonus');
    expect(account.setsCompleted).toBe(0);
    // Même filtre que sessionLogs et activityLogs (WorkoutLogsContext)
    const sessions = out.filter((l) => l.type !== 'quest_reward' && l.type !== 'ritual' && l.type !== 'item_bonus');
    expect(sessions.map((l) => l.id)).toEqual(['log-a']);
    const totals = aggregateGlobal(sessions, 'all');
    expect(totals.totalSessions).toBe(1);
    expect(totals.totalSets).toBe(4);
    expect(totals.totalVolume).toBe(3200);
  });

  it("réduit l'entrée d'XP quand de vraies séances arrivent, sans jamais compter deux fois", () => {
    const first = planRecovery([log('log-a', day(10), 1000)], null, 6000);
    const later = planRecovery([...first, log('log-b', day(5), 3000)], null, 6000);
    expect(later.find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(2000);
    expect(later.reduce((s, l) => s + l.xpEarned, 0)).toBe(6000);
  });
});

describe('nouvelle séance sous le plancher (#124)', () => {
  it("le complément baisse du gain : le total affiché reste au plancher", () => {
    const base = planRecovery([log('log-a', day(10), 300), log('log-b', day(12), 200)], null, 1000);
    expect(base.find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(500);
    const after = planRecovery([...base, log('log-new', day(14), 6)], null, 1000);
    expect(after.find((l) => l.id === ACCOUNT_XP_ID).xpEarned).toBe(494);
    expect(totalSyncableXP(after)).toBe(1000);
  });

  it("au-dessus du plancher, le gain est gardé et aucun complément n'existe", () => {
    const base = [log('log-a', day(10), 300), log('log-b', day(12), 200)];
    const after = planRecovery([...base, log('log-new', day(14), 6)], null, 400);
    expect(after.find((l) => l.id === ACCOUNT_XP_ID)).toBeUndefined();
    expect(totalSyncableXP(after)).toBe(506);
  });
});

describe("accountXpGain : gain réellement ajouté à l'XP du compte (#124)", () => {
  const withComplement = () => planRecovery([log('log-a', day(10), 300), log('log-b', day(12), 200)], null, 1000);

  it("sous le plancher, une petite séance n'ajoute rien", () => {
    expect(accountXpGain(withComplement(), 6)).toEqual({ gained: 0, absorbed: 6 });
  });

  it("une séance plus grande que l'écart au plancher n'ajoute que l'excédent", () => {
    expect(accountXpGain(withComplement(), 600)).toEqual({ gained: 100, absorbed: 500 });
  });

  it("sans entrée de complément, tout le gain compte", () => {
    const logs = planRecovery([log('log-a', day(10), 300), log('log-b', day(12), 200)], null, 400);
    expect(accountXpGain(logs, 6)).toEqual({ gained: 6, absorbed: 0 });
    expect(accountXpGain([], 120)).toEqual({ gained: 120, absorbed: 0 });
  });

  it("un gain nul ou invalide ne produit ni gain ni absorption", () => {
    expect(accountXpGain(withComplement(), 0)).toEqual({ gained: 0, absorbed: 0 });
    expect(accountXpGain(withComplement(), NaN)).toEqual({ gained: 0, absorbed: 0 });
  });
});

describe("absorbedXpMessage (#124)", () => {
  it("gain entièrement absorbé", () => {
    expect(absorbedXpMessage(0, 6)).toBe("Cette séance est enregistrée. Ton XP ne monte pas encore, car ton compte avait déjà de l'XP gagnée avant.");
  });

  it("gain en partie absorbé", () => {
    expect(absorbedXpMessage(100, 500)).toBe("Une partie de cette séance rejoint l'XP que ton compte avait déjà.");
  });

  it("aucune part absorbée : pas de texte", () => {
    expect(absorbedXpMessage(6, 0)).toBeNull();
  });
});

describe("XP affichée avec une grosse entrée de test (#114)", () => {
  const FLOOR = 6800;
  const real = [log('log-a', day(10), 1200), log('log-b', day(12), 800)];
  const debugEntry = log('log-d', day(11), 5000, { name: '[DEBUG:XP]' });
  // XP affichée par l'application : même calcul que WorkoutLogsContext (totalXP)
  const displayed = (items) => totalSyncableXP(items);

  it("appareil qui garde encore l'entrée de test : l'XP affichée égale l'XP du serveur", () => {
    const out = planRecovery([...real, debugEntry], null, FLOOR);
    expect(displayed(out)).toBe(FLOOR);
    // Cause de la régression : le total brut recompte l'entrée de test en plus du complément.
    expect(totalCumulativeXP(out)).toBe(FLOOR + 5000);
  });

  it("appareil au stockage vide : l'entrée de test du serveur n'est pas reprise", () => {
    const remote = [...real, debugEntry].map((l) => ({ id: l.id, data: l, deleted: false }));
    const { items } = mergeRemote([], remote, {}, (l) => l.date, isDebugLog);
    expect(items.map((l) => l.id).sort()).toEqual(['log-a', 'log-b']);
    expect(displayed(planRecovery(items, null, FLOOR))).toBe(FLOOR);
  });

  it("sans plancher supérieur, l'XP affichée est la somme des vraies séances", () => {
    const out = planRecovery([...real, debugEntry], null, 1500);
    expect(displayed(out)).toBe(2000);
  });
});
