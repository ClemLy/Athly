jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
// Sans jeton, l'envoi différé vers le compte s'arrête tout de suite.
jest.mock('../../utils/authStorage', () => ({ getToken: async () => null }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as stats from '../stats.service';

const NOW = new Date(2026, 6, 15, 12, 0); // mercredi 15 juillet, heure d'été
const daysAgo = (n, h = 12) => new Date(2026, 6, 15 - n, h).toISOString();
const set = (weight, reps, more = {}) => ({ weight, reps, completed: true, ...more });
const bench = (sets, more = {}) => ({ name: 'Développé couché', isCompound: true, targetMuscleGroup: 'pectoraux', bwFactor: 0, sets, ...more });
const log = (n, more = {}) => ({ id: `l${n}`, date: daysAgo(n), exercises: [], totalVolume: 0, setsCompleted: 0, ...more });

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

describe('niveaux', () => {
  it('le niveau change exactement au seuil', () => {
    const seuil = stats.xpForLevel(10);
    expect(stats.xpToLevel(seuil - 1).level).toBe(9);
    expect(stats.xpToLevel(seuil)).toMatchObject({ level: 10, currentInLevel: 0, progress: 0 });
  });

  it('est borné entre 0 et 200', () => {
    expect(stats.xpForLevel(0)).toBe(0);
    expect(stats.xpToLevel(-50).level).toBe(0);
    expect(stats.xpToLevel('illisible').level).toBe(0);
    expect(stats.xpToLevel(1e12)).toMatchObject({ level: 200, progress: 1 });
  });

  it.each([
    [0, 'novice'], [10, 'novice'], [11, 'initiate'], [31, 'athlete'], [51, 'competitor'], [71, 'warrior'],
    [91, 'elite'], [111, 'master'], [141, 'grandmaster'], [171, 'legend'], [200, 'god'], [999, 'god'],
  ])('niveau %i : rang %s', (level, tier) => {
    expect(stats.getRank(level).tier).toBe(tier);
  });

  it.each([[-3, 1], [0, 1], [3, 1.1], [7, 1.2], [30, 1.5], [60, 1.8], [90, 2], [365, 4.5], [730, 7], [5000, 7]])(
    'série de %i jours : multiplicateur %f', (days, multiplier) => {
      expect(stats.getStreakMultiplier(days).multiplier).toBe(multiplier);
    });

  it("n'annonce un palier qu'à partir de 3 jours", () => {
    expect(stats.getStreakMultiplier(2).label).toBeNull();
    expect(stats.getStreakMultiplier(8).label).toBe('Semaine de feu');
  });
});

describe('calculs d\'une séance', () => {
  it('compte séries et volume, pas les échauffements ni les séries non faites', () => {
    const exercises = [bench([set(40, 10, { warmup: true }), set(60, 10), { weight: 60, reps: 10, completed: false }])];
    expect(stats.computeWorkoutStats({ exercises })).toEqual({
      totalVolume: 600, setsCompleted: 1, muscleDistribution: { pectoraux: 600 }, xpEarned: 10 + (600 * 1.2) / 20,
    });
  });

  it('ajoute le poids du corps en calisthénie', () => {
    expect(stats.effectiveLoad({ bwFactor: 1 }, { weight: 10 }, 60)).toBe(70);
    expect(stats.effectiveLoad({ bwFactor: 1 }, {}, null)).toBe(stats.DEFAULT_BODYWEIGHT);
  });

  it('compte une tenue en secondes sans tonnage', () => {
    const exercises = [{ name: 'Tenue', bwFactor: 1, targetMuscleGroup: 'abdos', sets: [{ seconds: 30, completed: true }] }];
    const r = stats.computeWorkoutStats({ exercises, bodyweightKg: 60 });
    expect(r).toMatchObject({ totalVolume: 0, setsCompleted: 1, muscleDistribution: { abdos: 600 } });
    expect(r.xpEarned).toBe(10 + 30 * 3);
  });

  it('accepte une séance vide', () => {
    expect(stats.computeWorkoutStats(null)).toMatchObject({ totalVolume: 0, xpEarned: 0 });
    expect(stats.computeXP(undefined)).toBe(0);
    expect(stats.computeXP({ exercises: [{ name: 'x' }] })).toBe(0);
  });

  it('construit le log avec le multiplicateur de la série en cours', () => {
    const prev = [1, 2, 3].map((n) => log(n));
    const workout = { name: 'Push', durationSeconds: 1800, exercises: [bench([set(60, 10), set(20, 5, { warmup: true })])] };
    const built = stats.buildLogFromWorkout(workout, prev);
    expect(built).toMatchObject({ name: 'Push', streakAtFinish: 3, xpMultiplier: 1.1, totalVolume: 600, totalSets: 1 });
    expect(built.xpEarned).toBe(Math.round(46 * 1.1));
    expect(built.exercises[0].sets[1].warmup).toBe(true);
  });

  it('divise par dix une séance de moins de 15 minutes', () => {
    const workout = { durationSeconds: 600, exercises: [bench([set(60, 10)])] };
    expect(stats.buildLogFromWorkout(workout).xpEarned).toBe(5);
  });

  it('reclasse les anciens exercices rangés dans « Autre »', () => {
    const old = log(1, { muscleDistribution: { other: 600 }, exercises: [bench([set(60, 10)])] });
    expect(stats.repairMuscleDistribution(old).muscleDistribution).toEqual({ pectoraux: 600 });
    const empty = log(1, { muscleDistribution: { other: 600 } });
    expect(stats.repairMuscleDistribution(empty)).toBe(empty);
  });
});

describe('historique', () => {
  it('rend les séances de la plus récente à la plus ancienne', async () => {
    await stats.addLog(log(3));
    await stats.addLog(log(1));
    await stats.addLog(log(2));
    expect((await stats.listLogs()).map((l) => l.id)).toEqual(['l1', 'l2', 'l3']);
    await stats.removeLog('l2');
    expect((await stats.listLogs()).map((l) => l.id)).toEqual(['l1', 'l3']);
    await stats.clearLogs();
    expect(await stats.listLogs()).toEqual([]);
  });

  it("donne de l'XP à deux séances par jour, bonus et rituel non comptés", async () => {
    await stats.addBonusXpLog('Fiole', 200);
    await stats.addRitualLog('stretch', 'Étirements');
    const add = (id) => stats.addLog({ ...log(0), id, xpEarned: 100 });
    expect((await add('a')).xpEarned).toBe(100);
    expect((await add('b')).xpEarned).toBe(100);
    expect((await add('c')).xpEarned).toBe(0);
  });

  it('enregistre un seul rituel par jour', async () => {
    expect(await stats.addRitualLog('stretch', 'Étirements')).toMatchObject({ type: 'ritual', xpEarned: 20 });
    expect(await stats.addRitualLog('cardio', 'Cardio')).toBeNull();
  });

  it('ignore un bonus nul', async () => {
    expect(await stats.addBonusXpLog('Fiole', 0)).toBeNull();
    expect(await stats.listLogs()).toEqual([]);
  });
});

describe('agrégats', () => {
  const logs = [
    log(0, { totalVolume: 1000, setsCompleted: 10, muscleDistribution: { dos: 1000 } }),
    log(10, { totalVolume: 500, setsCompleted: 5, muscleDistribution: { dos: 200, bras: 300 } }),
    log(100, { totalVolume: 50, setsCompleted: 1 }),
  ];

  it.each([['week', 1, 1000, 7], ['month', 2, 1500, 5], ['all', 3, 1550, 12]])(
    'période %s', (period, sessions, volume, bars) => {
      const r = stats.aggregateGlobal(logs, period);
      expect(r).toMatchObject({ totalSessions: sessions, totalVolume: volume });
      expect(r.timeline).toHaveLength(bars);
      expect(r.timeline.reduce((n, b) => n + b.value, 0)).toBe(volume);
    });

  it('cumule les groupes musculaires et marque les jours', () => {
    const r = stats.aggregateGlobal(logs, 'month');
    expect(r.muscleDistribution).toEqual({ dos: 1200, bras: 300 });
    expect(r.calendarDates).toEqual({ '2026-07-15': true, '2026-07-05': true });
  });

  it('affiche douze mois différents un 31', () => {
    jest.setSystemTime(new Date(2026, 11, 31, 12));
    const keys = stats.aggregateGlobal([], 'all').timeline.map((b) => b.key);
    expect(keys[0]).toBe('2026-01');
    expect(keys[11]).toBe('2026-12');
    expect(new Set(keys).size).toBe(12);
  });

  it('la carte annuelle a un jour par case, changements d\'heure compris', () => {
    const { cols, totalDaysWithWorkout, totalVolume } = stats.aggregateActivityHeatmap([...logs, { date: 'illisible' }]);
    const days = cols.flat();
    expect(days).toHaveLength(53 * 7);
    expect(new Set(days.map((d) => d.date)).size).toBe(53 * 7);
    expect(cols.every((week) => new Date(`${week[0].date}T12:00`).getDay() === 1)).toBe(true);
    expect(days.filter((d) => d.inRange)).toHaveLength(365);
    expect(days.find((d) => d.date === '2026-07-15')).toMatchObject({ volume: 1000, inRange: true, intensity: 3 });
    expect({ totalDaysWithWorkout, totalVolume }).toEqual({ totalDaysWithWorkout: 3, totalVolume: 1550 });
  });

  it('additionne l\'XP sans les entrées de test pour le serveur', () => {
    const all = [log(1, { xpEarned: 100 }), log(2, { xpEarned: 50, debug: true })];
    expect(stats.totalCumulativeXP(all)).toBe(150);
    expect(stats.totalSyncableXP(all)).toBe(100);
    expect(stats.totalCumulativeXP(null)).toBe(0);
  });
});

describe('série de jours', () => {
  it('reste en vie tant que la journée n\'est pas finie', () => {
    expect(stats.computeStreak([log(1), log(2)])).toBe(2);
    expect(stats.computeStreak([log(0), log(1), log(2)])).toBe(3);
  });

  it('s\'arrête au premier jour manqué et ignore les séances trop courtes', () => {
    expect(stats.computeStreak([log(0), log(2)])).toBe(1);
    expect(stats.computeStreak([log(0, { shortSession: true })])).toBe(0);
    expect(stats.computeStreak([{ date: 'illisible' }])).toBe(0);
    expect(stats.computeStreak([])).toBe(0);
  });
});

describe('par exercice', () => {
  const logs = [
    log(1, { exercises: [bench([set(70, 5), set(70, 5)], { id: 'dc' })] }),
    log(5, { exercises: [bench([set(60, 10), set(100, 1, { warmup: true })], { name: 'developpe couche' })] }),
    log(6),
  ];

  it('retrouve un exercice par identifiant ou par nom, accents ignorés', () => {
    expect(stats.getExerciseSessions(logs, { id: 'dc' })).toHaveLength(1);
    expect(stats.getExerciseSessions(logs, 'Développé couché').map((s) => s.logId)).toEqual(['l5', 'l1']);
    expect(stats.getExerciseSessions(logs, null)).toEqual([]);
  });

  it('calcule les records sans les échauffements', () => {
    expect(stats.aggregateExercise(logs, { name: 'Développé couché' })).toMatchObject({
      prWeight: 70, prVolume: 700, prReps: 10, prEstimate1RM: 81.7, totalSessions: 2,
      suggestedNext: { weight: 72.5, reason: 'progress', delta: 2.5 },
    });
    expect(stats.getPersonalRecords(logs, [{ name: 'Développé couché', group: 'pectoraux' }, { name: 'Squat', group: 'jambes' }])
      .map((r) => [r.name, r.prWeight, r.hasData])).toEqual([['Développé couché', 70, true], ['Squat', 0, false]]);
    expect(stats.getPersonalRecords(logs, null)).toEqual([]);
  });

  it('propose de garder la charge après une série manquée', () => {
    const missed = [{ isCompound: false, sets: [set(20, 10), { weight: 20, reps: 0, completed: false }] }];
    expect(stats.suggestNextWeight(missed)).toEqual({ weight: 20, reason: 'consolidate' });
    expect(stats.suggestNextWeight([{ sets: [set(20, 10)] }])).toMatchObject({ weight: 21 });
    expect(stats.suggestNextWeight([{ sets: [set(0, 10)] }])).toBeNull();
    expect(stats.suggestNextWeight([{ sets: [set(20, 10, { warmup: true })] }])).toBeNull();
    expect(stats.suggestNextWeight([])).toBeNull();
  });

  it('détecte un record de charge, de répétitions ou de durée', () => {
    const pull = (reps) => ({ name: 'Traction', sets: [set(0, reps)] });
    const plank = (seconds) => ({ name: 'Planche', sets: [{ seconds, completed: true }] });
    const older = log(3, { exercises: [bench([set(60, 5)]), pull(8), plank(30)] });
    const now = log(0, { exercises: [bench([set(62.5, 5)]), pull(10), plank(45), { name: 'Vide', sets: [] }] });
    expect(stats.findNewPRsInLog(now, [now, older])).toEqual([
      { name: 'Développé couché', oldPR: 60, newPR: 62.5, unit: 'kg', delta: 2.5 },
      { name: 'Traction', oldPR: 8, newPR: 10, unit: 'reps', delta: 2 },
      { name: 'Planche', oldPR: 30, newPR: 45, unit: 's', delta: 15 },
    ]);
  });

  it('ne fête pas un premier essai au poids du corps', () => {
    const first = log(0, { exercises: [{ name: 'Traction', sets: [set(0, 8)] }] });
    expect(stats.findNewPRsInLog(first, [first])).toEqual([]);
    expect(stats.findNewPRsInLog(null, [])).toEqual([]);
  });
});

describe('groupe musculaire conseillé', () => {
  it('commence par les pectoraux puis prend le moins travaillé', () => {
    expect(stats.recommendNextMuscleGroup([])).toBe('pectoraux');
    const recent = log(1, { muscleDistribution: { pectoraux: 500, dos: 200, jambes: 100, epaules: 300, bras: 300, abdos: 100 } });
    const old = log(30, { muscleDistribution: { jambes: 9999 } });
    expect(stats.recommendNextMuscleGroup([recent, old])).toBe('jambes');
  });
});

describe('outils de test', () => {
  const total = async () => stats.totalCumulativeXP(await stats.listLogs());

  it('atteint le niveau demandé sans toucher aux vraies séances', async () => {
    await stats.addLog(log(1, { xpEarned: 100 }));
    await stats.debugSetLevel(20);
    await stats.debugSetLevel(12);
    expect(stats.xpToLevel(await total()).level).toBe(12);
    await stats.debugClearDebugLogs();
    expect((await stats.listLogs()).map((l) => l.id)).toEqual(['l1']);
  });

  it('ajoute ou complète l\'XP', async () => {
    await stats.debugAddXP(100);
    await stats.debugSetXP(250);
    await stats.debugSetXP(10);
    expect(await total()).toBe(250);
  });

  it('simule une série, des séances et des répétitions', async () => {
    await stats.debugSetStreak(5);
    expect(stats.computeStreak(await stats.listLogs())).toBe(5);
    await stats.debugAddSessions(3);
    await stats.debugSimulateReps(400);
    expect(await stats.listLogs()).toHaveLength(10);
  });

  it('remplit de quoi débloquer les trophées, une seule fois', async () => {
    await stats.debugUnlockAll(48);
    expect(await stats.listLogs()).toHaveLength(3);
    await stats.debugUnlockAll(50);
    expect(await stats.listLogs()).toHaveLength(3);
  });

  it('libère le quota du jour', async () => {
    await stats.addLog(log(0, { xpEarned: 100 }));
    await stats.debugResetDailyXP();
    expect((await stats.listLogs())[0].date.slice(0, 10)).toBe('2026-07-14');
  });
});
