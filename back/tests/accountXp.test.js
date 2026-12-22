const { accountXp, ACCOUNT_XP_ID } = require('../utils/accountXp');
const cases = require('./fixtures/xpDuCompte.json');

const DATE = '2026-12-20T18:00:00.000Z';
const log = (l) => ({ date: DATE, name: 'Séance', ...l });

describe('accountXp (décision 0004)', () => {
  // Mêmes cas que front/src/utils/__tests__/accountXp.test.js.
  it.each(cases)('$cas', ({ logs, plancher, plancherLe, xp }) => {
    expect(accountXp(logs.map(log), plancher, plancherLe)).toBe(xp);
  });

  it("ignore l'entrée de complément, quelle que soit sa valeur", () => {
    const logs = [log({ id: 'a', xpEarned: 300 }), log({ id: ACCOUNT_XP_ID, xpEarned: 5000 })];
    expect(accountXp(logs, 1000)).toBe(1000);
  });

  it('ne compte pas une séance reconstruite quand la vraie séance est là', () => {
    const restored = log({ id: 'log-srv-w1', serverWorkoutId: 'w1', xpEarned: 90 });
    const real = log({ id: 'log-a', serverWorkoutId: 'w1', xpEarned: 100, aboveFloor: true });
    expect(accountXp([restored], 0)).toBe(90);
    expect(accountXp([restored, real], 0)).toBe(100);
  });

  it('compte deux séances lancées depuis le même modèle', () => {
    const logs = ['a', 'b'].map((id) => log({ id, serverWorkoutId: 'w1', xpEarned: 50, aboveFloor: true }));
    expect(accountXp(logs, 0)).toBe(100);
  });

  // Ancienne règle (décision 0001) : max(somme avec le complément, plancher).
  it.each([
    ['plancher au-dessus de la somme', 1000, [300, 200], 500],
    ['plancher égal à la somme', 500, [300, 200], 0],
    ['plancher sous la somme', 400, [300, 200], 0],
    ['plancher à zéro', 0, [300, 200], 0],
    ['séances toutes à 0 XP', 135, [0, 0, 0], 135],
    ['aucune séance', 800, [], 800],
  ])("compte existant, %s : l'XP ne change pas avec la nouvelle règle", (_, floor, xps, complement) => {
    const logs = xps.map((xpEarned, i) => log({ id: `s${i}`, xpEarned }));
    if (complement) logs.push(log({ id: ACCOUNT_XP_ID, xpEarned: complement }));
    const before = Math.max(logs.reduce((s, l) => s + l.xpEarned, 0), floor);
    expect(accountXp(logs, floor)).toBe(before);
  });
});
