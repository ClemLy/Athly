import {
  TROPHY_CATALOG, TROPHY_CATEGORIES, TROPHY_FILTER_TABS, evaluateTrophies, maxStreak, daysSpanned, weeklyConsecutive,
} from '../trophyCatalog';
import { BACKEND_CATEGORY_MAP } from '../backendTrophyCategories';

const at = (y, m, d, h = 12) => ({ date: new Date(y, m - 1, d, h).toISOString() });
const days = (n) => Array.from({ length: n }, (_, i) => at(2026, 6, 1 + i));
const unlocked = (id, { level = 0, sessions = 0, logs = [], xp = 0 } = {}) =>
  evaluateTrophies(level, sessions, logs, xp).find((t) => t.id === id).unlocked;

it.each([
  ['ignition', { sessions: 1 }, { sessions: 0 }],
  ['promise', { level: 10 }, { level: 9 }],
  ['apprenti', { level: 25 }, { level: 24 }],
  ['centurion', { sessions: 50 }, { sessions: 49 }],
  ['veteran', { level: 75 }, { level: 74 }],
  ['demi_dieu', { level: 150 }, { level: 149 }],
  ['titan', { logs: [{ totalVolume: 6000 }, { totalVolume: 4000 }] }, { logs: [{ totalVolume: 9999 }] }],
  ['colossus', { logs: [{ totalVolume: 50000 }] }, {}],
  ['volume_king', { logs: [{ totalVolume: 100000 }] }, {}],
  ['iron_will', { logs: days(3) }, { logs: [at(2026, 6, 1), at(2026, 6, 2), at(2026, 6, 4)] }],
  ['machine', { logs: [{ setsCompleted: 25 }] }, { logs: [{ setsCompleted: 24 }] }],
  ['legionnaire', { sessions: 100 }, { sessions: 99 }],
  ['forge', { logs: [{ setsCompleted: 500 }] }, {}],
  ['polyvalent', { logs: [{ muscleDistribution: { a: 1, b: 1, c: 1 } }, { muscleDistribution: { d: 1, e: 1 } }] }, { logs: [{}] }],
  ['marathonien', { logs: [{ durationSeconds: 3600 }] }, { logs: [{ durationSeconds: 3599 }] }],
  ['ultra_marathon', { logs: [{ durationSeconds: 5400 }] }, {}],
  ['demi_legende', { level: 50 }, {}],
  ['xp_millionaire', { xp: 1000000 }, { xp: 999999 }],
  ['speed_demon', { logs: [{ durationSeconds: 1200, setsCompleted: 3 }] }, { logs: [{ durationSeconds: 0, setsCompleted: 3 }] }],
  ['night_owl', { logs: [at(2026, 6, 1, 23)] }, { logs: [at(2026, 6, 1, 4), {}] }],
  ['determined', { logs: [at(2026, 1, 1)] }, { logs: [at(2026, 1, 2), {}] }],
  ['early_bird', { logs: [at(2026, 6, 1, 5)] }, { logs: [at(2026, 6, 1, 6), {}] }],
  ['dawn_warrior', { logs: [at(2026, 6, 1, 4)] }, { logs: [at(2026, 6, 1, 5), {}] }],
  ['midnight_wolf', { logs: [at(2026, 6, 1, 0)] }, { logs: [at(2026, 6, 1, 1), {}] }],
  ['streak_hunter', { logs: days(7) }, { logs: days(6) }],
  ['ultra_streak', { logs: days(30) }, { logs: days(29) }],
  ['athly_god', { level: 200 }, { level: 199 }],
  ['corps_bronze', { logs: [{ setsCompleted: 50 }] }, {}],
  ['corps_silver', { logs: [{ setsCompleted: 150 }] }, {}],
  ['corps_gold', { logs: [{ setsCompleted: 400 }] }, {}],
  ['corps_platinum', { logs: [{ setsCompleted: 800 }] }, {}],
  ['corps_diamond', { logs: [{ setsCompleted: 1500 }] }, {}],
  ['reg_3m', { logs: [at(2026, 1, 1), at(2026, 4, 5)] }, { logs: [at(2026, 1, 1), at(2026, 3, 1)] }],
  ['reg_6m', { logs: [at(2026, 1, 1), at(2026, 7, 5)] }, {}],
  ['reg_9m', { logs: [at(2026, 1, 1), at(2026, 10, 5)] }, {}],
  ['reg_12m', { logs: [at(2025, 1, 1), at(2026, 1, 5)] }, {}],
  ['athly_birthday', { logs: [at(2026, 5, 13)] }, { logs: [at(2026, 5, 14), {}] }],
])('%s', (id, ok, ko) => {
  expect(unlocked(id, ok)).toBe(true);
  expect(unlocked(id, ko)).toBe(false);
});

describe('semaines de suite', () => {
  const weeks = (y, m, d, n) => Array.from({ length: n }, (_, i) => at(y, m, d + 7 * i));

  it('compte cinq semaines à tout moment de l\'année', () => {
    expect(weeklyConsecutive(weeks(2026, 2, 16, 5), 5)).toBe(true); // semaines 8 à 12
    expect(weeklyConsecutive(weeks(2026, 12, 7, 5), 5)).toBe(true); // passage à 2027
    expect(unlocked('iron_discipline', { logs: weeks(2026, 6, 1, 5) })).toBe(true);
  });

  it('s\'arrête à une semaine manquée', () => {
    const logs = weeks(2026, 6, 1, 5);
    logs.splice(2, 1);
    expect(weeklyConsecutive(logs, 5)).toBe(false);
    expect(weeklyConsecutive([], 5)).toBe(false);
    expect(weeklyConsecutive([{ date: 'illisible' }], 5)).toBe(false);
  });

  it('ne compte pas deux fois la semaine du nouvel an', () => {
    expect(weeklyConsecutive([at(2025, 12, 30), at(2026, 1, 2)], 2)).toBe(false);
  });
});

it('gère un historique vide ou illisible', () => {
  expect(maxStreak([])).toBe(0);
  expect(maxStreak([at(2026, 6, 1)])).toBe(1);
  expect(daysSpanned([])).toBe(0);
  expect(daysSpanned([{ date: 'illisible' }])).toBe(0);
});

it('un forçage de test prime sur la condition sans la masquer', () => {
  const find = (o) => evaluateTrophies(10, 0, [], 0, o).find((t) => t.id === 'promise');
  expect(find({ promise: false })).toMatchObject({ unlocked: false, naturalUnlocked: true });
});

it('chaque trophée a un identifiant unique et une catégorie connue', () => {
  expect(new Set(TROPHY_CATALOG.map((t) => t.id)).size).toBe(TROPHY_CATALOG.length);
  const known = TROPHY_CATEGORIES.map((c) => c.id);
  TROPHY_CATALOG.forEach((t) => expect(known).toContain(t.category));
});

it('chaque catégorie est dans un seul onglet', () => {
  const inTabs = TROPHY_FILTER_TABS.flatMap((t) => t.categories || []);
  expect(new Set(inTabs).size).toBe(inTabs.length);
  [...TROPHY_CATEGORIES.map((c) => c.id), ...Object.values(BACKEND_CATEGORY_MAP)].forEach((c) => expect(inTabs).toContain(c));
});
