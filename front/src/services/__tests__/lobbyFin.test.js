jest.mock('../../api/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

import API from '../../api/api';
import { finishLobbyReliably } from '../lobby.service';

const ME = 'moi';
const lobby = (status, mine) => ({
  status, xpBonusPercent: status === 'completed' ? 0.15 : 0, memberCount: 2,
  members: [{ user: { _id: ME }, status: mine }, { user: { _id: 'ami' }, status: 'ready' }],
});
const lost = { network: true };
const ok = (l, extra = {}) => ({ data: { lobby: l }, ...extra });

// Avance les minuteurs au fil des essais, sans attendre pour de vrai.
async function run(isCancelled) {
  const result = finishLobbyReliably('s1', ME, isCancelled);
  await jest.runAllTimersAsync();
  return result;
}

beforeEach(() => { jest.useFakeTimers(); jest.resetAllMocks(); });
afterEach(() => jest.useRealTimers());

describe('fin de séance Multi quand la réponse se perd (#226)', () => {
  it('réponse reçue : aucun appel de plus', async () => {
    API.post.mockResolvedValue(ok(lobby('completed', 'finished')));
    expect((await run()).xpBonusPercent).toBe(0.15);
    expect(API.get).not.toHaveBeenCalled();
  });

  it('réponse perdue, séance close côté serveur : le bonus est retrouvé', async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockResolvedValue(ok(lobby('completed', 'finished')));
    expect(await run()).toMatchObject({ status: 'completed', xpBonusPercent: 0.15 });
    expect(API.post).toHaveBeenCalledTimes(1);
  });

  it("réponse perdue, un ami joue encore : le salon est rendu pour l'attendre", async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockResolvedValue(ok(lobby('active', 'finished')));
    expect(await run()).toMatchObject({ status: 'active' });
  });

  it('demande jamais arrivée : elle est renvoyée', async () => {
    API.post.mockRejectedValueOnce(lost).mockResolvedValue(ok(lobby('completed', 'finished')));
    API.get.mockResolvedValue(ok(lobby('active', 'ready')));
    expect(await run()).toMatchObject({ status: 'completed' });
    expect(API.post).toHaveBeenCalledTimes(2);
  });

  it('réseau coupé puis revenu : le bonus est retrouvé', async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockRejectedValueOnce(lost).mockResolvedValue(ok(lobby('completed', 'finished')));
    expect(await run()).toMatchObject({ status: 'completed' });
  });

  it("une copie hors ligne du salon n'est pas prise pour son état actuel", async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockResolvedValue(ok(lobby('completed', 'finished'), { fromCache: true }));
    expect(await run()).toBeNull();
  });

  it('réseau toujours coupé : abandon après quatre essais, la séance reste enregistrable', async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockRejectedValue(lost);
    expect(await run()).toBeNull();
    expect(API.post).toHaveBeenCalledTimes(4);
  });

  it.each([403, 404])('salon refusé ou disparu (%i) : pas de nouvel essai', async (status) => {
    API.post.mockRejectedValue({ status });
    expect(await run()).toBeNull();
    expect(API.post).toHaveBeenCalledTimes(1);
  });

  it("le joueur n'attend plus : aucun autre essai", async () => {
    API.post.mockRejectedValue(lost);
    API.get.mockRejectedValue(lost);
    expect(await run(() => true)).toBeNull();
    expect(API.post).toHaveBeenCalledTimes(1);
  });
});
