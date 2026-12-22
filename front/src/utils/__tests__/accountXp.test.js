import { withComplement, ACCOUNT_XP_ID } from '../accountXp';
import { totalSyncableXP } from '../../services/stats.service';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const cases = require('../../../../back/tests/fixtures/xpDuCompte.json');
const log = (l) => ({ date: '2026-12-20T18:00:00.000Z', name: 'Séance', ...l });

describe("XP affichée : même résultat que le serveur (décision 0004)", () => {
  // Mêmes cas que back/tests/accountXp.test.js. L'application n'écrit jamais d'XP négative.
  it.each(cases.filter((c) => !c.cas.includes('négative')))('$cas', ({ logs, plancher, plancherLe, xp }) => {
    const out = withComplement(logs.map(log), { xpFloor: plancher, xpFloorAt: plancherLe });
    expect(totalSyncableXP(out)).toBe(xp);
  });

  it('recalculer deux fois donne le même historique', () => {
    const floor = { xpFloor: 1000 };
    const once = withComplement([log({ id: 'a', xpEarned: 300 })], floor);
    expect(withComplement(once, floor)).toEqual(once);
  });

  it('plancher inconnu : historique inchangé', () => {
    const logs = [log({ id: ACCOUNT_XP_ID, xpEarned: 5 })];
    expect(withComplement(logs, { xpFloor: null })).toBe(logs);
  });
});
