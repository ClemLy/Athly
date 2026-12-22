// Coupure, reprise et deux appareils (#75). Chaque appareil a son stockage et ses
// modules ; le serveur applique les mêmes règles que back/controllers/cloud.controller.js.

// api et authStorage sont chargés à la demande, hors des modules isolés : ils
// répondent pour l'appareil en cours d'utilisation.
let mockDevice;
jest.mock('../../utils/authStorage', () => ({ getToken: async () => 'jeton' }));
jest.mock('../../api/api', () => ({
  __esModule: true,
  default: { get: (...a) => mockDevice.api.get(...a), post: (...a) => mockDevice.api.post(...a) },
}));

function createServer() {
  const items = new Map();
  return {
    items,
    alive: () => [...items.values()].filter((i) => !i.deleted).map((i) => i.id).sort(),
    list: () => ({ success: true, items: [...items.values()] }),
    sync({ puts, dels }) {
      puts.forEach((p) => items.set(p.id, { id: p.id, data: JSON.parse(JSON.stringify(p)), deleted: false }));
      dels.forEach((id) => items.set(id, { id, data: null, deleted: true }));
    },
  };
}

function createDevice(server) {
  const store = new Map();
  const network = { online: true, loseNextAnswer: false };
  const storage = {
    getItem: async (k) => (store.has(k) ? store.get(k) : null),
    setItem: async (k, v) => { store.set(k, v); },
    removeItem: async (k) => { store.delete(k); },
    multiRemove: async (keys) => { keys.forEach((k) => store.delete(k)); },
    getAllKeys: async () => [...store.keys()],
  };
  const call = async (fn) => {
    if (!network.online) throw new Error('hors ligne');
    const data = fn();
    if (network.loseNextAnswer) { network.loseNextAnswer = false; throw new Error('réponse perdue'); }
    return { data };
  };

  // Relancer l'application : nouveaux modules, même stockage.
  const start = () => {
    let stats;
    jest.isolateModules(() => {
      jest.doMock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: storage }));
      stats = require('../stats.service');
    });
    return stats;
  };

  let app = start();
  const device = {
    network,
    api: { get: () => call(() => server.list()), post: (_, body) => call(() => server.sync(body)) },
    get app() { mockDevice = device; return app; },
    restart: () => { app = start(); },
    // Même enchaînement que l'ouverture de l'application, sans attendre le délai d'envoi.
    sync: async () => { await device.app.logsCloud.pullAndMerge(); await device.app.logsCloud.flush(); },
    ids: async () => (await device.app.listLogs()).map((l) => l.id).sort(),
    xp: async () => device.app.totalSyncableXP(await device.app.listLogs()),
  };
  return device;
}

const session = (id, day = 22, xpEarned = 10) => ({
  id, date: `2026-12-${day}T14:00:00.000Z`, name: 'Séance', xpEarned, exercises: [],
});

let server;
let phone;
beforeEach(() => { server = createServer(); phone = createDevice(server); });

describe('coupure et reprise', () => {
  it('une séance terminée hors ligne part au retour du réseau, une seule fois', async () => {
    phone.network.online = false;
    await phone.app.addLog(session('a'));
    await phone.sync();
    expect(server.alive()).toEqual([]);
    expect(await phone.ids()).toEqual(['a']);

    phone.network.online = true;
    await phone.sync();
    await phone.sync();
    expect(server.alive()).toEqual(['a']);
    expect(await phone.ids()).toEqual(['a']);
  });

  it("l'application fermée hors ligne garde la séance et l'envoie à la réouverture", async () => {
    phone.network.online = false;
    await phone.app.addLog(session('a'));
    phone.restart();
    expect(await phone.ids()).toEqual(['a']);
    phone.network.online = true;
    await phone.sync();
    expect(server.alive()).toEqual(['a']);
  });

  it("réponse perdue après l'écriture : le renvoi ne crée pas de double", async () => {
    await phone.app.addLog(session('a'));
    phone.network.loseNextAnswer = true;
    await phone.app.logsCloud.flush();
    expect(server.alive()).toEqual(['a']);
    await phone.sync();
    expect(server.items.size).toBe(1);
    expect(await phone.xp()).toBe(10);
  });

  it('coupure au milieu de plusieurs jours sans réseau : tout part à la reprise', async () => {
    await phone.app.addLog(session('a', 18));
    await phone.app.logsCloud.flush();
    phone.network.online = false;
    for (const [id, day] of [['b', 19], ['c', 20], ['d', 21]]) await phone.app.addLog(session(id, day));
    await phone.app.removeLog('b');
    phone.network.online = true;
    await phone.sync();
    expect(server.alive()).toEqual(['a', 'c', 'd']);
  });
});

it("web : le retour du réseau envoie la file sans fermer l'application", async () => {
  const listeners = {};
  global.window = { addEventListener: (name, fn) => { listeners[name] = fn; } };
  try {
    const web = createDevice(server);
    web.network.online = false;
    await web.app.addLog(session('a'));
    web.network.online = true;
    listeners.online();
    // Bien avant le délai d'envoi habituel (1,5 s) : seul l'événement peut l'avoir envoyée.
    await new Promise((r) => { setTimeout(r, 100); });
    expect(server.alive()).toEqual(['a']);
  } finally {
    delete global.window;
  }
});

describe('deux appareils', () => {
  let tablet;
  beforeEach(() => { tablet = createDevice(server); });
  const settle = async () => { for (const d of [phone, tablet, phone, tablet]) await d.sync(); };

  it('une séance hors ligne sur chacun : les deux se retrouvent partout', async () => {
    phone.network.online = false;
    tablet.network.online = false;
    await phone.app.addLog(session('a', 20));
    await tablet.app.addLog(session('b', 21));
    phone.network.online = true;
    tablet.network.online = true;
    await settle();
    expect(server.alive()).toEqual(['a', 'b']);
    expect(await phone.ids()).toEqual(['a', 'b']);
    expect(await tablet.ids()).toEqual(['a', 'b']);
    expect(await phone.xp()).toBe(await tablet.xp());
  });

  it("une séance supprimée sur l'un disparaît de l'autre, sans emporter sa séance hors ligne", async () => {
    await phone.app.addLog(session('a', 20));
    await settle();
    tablet.network.online = false;
    await tablet.app.addLog(session('b', 21));
    await phone.app.removeLog('a');
    await phone.sync();
    tablet.network.online = true;
    await settle();
    expect(server.alive()).toEqual(['b']);
    expect(await phone.ids()).toEqual(['b']);
    expect(await tablet.ids()).toEqual(['b']);
  });

  it('un appareil neuf retrouve tout', async () => {
    for (const [id, day] of [['a', 19], ['b', 20]]) await phone.app.addLog(session(id, day));
    await phone.sync();
    await tablet.sync();
    expect(await tablet.ids()).toEqual(['a', 'b']);
  });

  it('la même quête validée hors ligne sur les deux ne compte qu\'une fois', async () => {
    phone.network.online = false;
    tablet.network.online = false;
    const quest = [{ id: 'vol_800', xp: 500 }];
    await phone.app.addQuestRewards('2026-12-22', quest);
    await tablet.app.addQuestRewards('2026-12-22', quest);
    phone.network.online = true;
    tablet.network.online = true;
    await settle();
    expect(server.alive()).toEqual(['quest-2026-12-22-vol_800']);
    expect(await phone.xp()).toBe(500);
    expect(await tablet.xp()).toBe(500);
  });
});
