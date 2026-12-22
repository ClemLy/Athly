const makeWorker = (state) => {
  const listeners = new Set();
  return {
    state,
    postMessage: jest.fn(),
    addEventListener: (_, f) => listeners.add(f),
    removeEventListener: (_, f) => listeners.delete(f),
    become(next) { this.state = next; [...listeners].forEach((f) => f()); },
  };
};

// Navigateur réduit à ce que lit le module.
function load({ os = 'web', controller = {}, reg = {}, applied = null } = {}) {
  const handlers = {};
  const on = (name, f) => { handlers[name] = f; };
  const store = new Map(applied ? [['athly:update:applied', applied]] : []);
  const registration = { waiting: null, installing: null, addEventListener: on, update: jest.fn(async () => {}), ...reg };
  const serviceWorker = {
    controller, addEventListener: on, getRegistration: async () => registration, ready: Promise.resolve(registration),
  };
  const globals = {
    navigator: { serviceWorker },
    window: {
      localStorage: {
        getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
      },
      location: { reload: jest.fn() },
      addEventListener: on,
    },
    document: { visibilityState: 'visible', addEventListener: on, querySelector: () => ({ getAttribute: () => 'build-1' }) },
  };
  Object.entries(globals).forEach(([k, value]) => Object.defineProperty(global, k, { value, configurable: true, writable: true }));
  let mod;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    mod = require('../appUpdate');
  });
  return { mod, handlers, registration, serviceWorker, store, reload: globals.window.location.reload };
}

const saved = ['navigator', 'window', 'document'].map((k) => [k, Object.getOwnPropertyDescriptor(global, k)]);
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  saved.forEach(([k, d]) => { delete global[k]; if (d) Object.defineProperty(global, k, d); });
});

describe('recherche', () => {
  it('trouve une version en attente', async () => {
    const { mod } = load({ reg: { waiting: makeWorker('installed') } });
    const seen = jest.fn();
    const stop = mod.subscribeUpdate(seen);
    expect(await mod.checkForUpdate()).toBe('available');
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ waiting: true }));
    stop();
  });

  it('attend la fin d\'une installation', async () => {
    const worker = makeWorker('installing');
    const { mod, registration } = load();
    registration.update.mockImplementation(async () => { registration.installing = worker; });
    const result = mod.checkForUpdate();
    await jest.advanceTimersByTimeAsync(0);
    registration.waiting = worker;
    worker.become('installed');
    expect(await result).toBe('available');
  });

  it('dit quand il n\'y a rien, pas de réseau, ou pas de service worker', async () => {
    expect(await load().mod.checkForUpdate()).toBe('up-to-date');
    expect(await load({ reg: { update: async () => { throw new Error('réseau'); } } }).mod.checkForUpdate()).toBe('error');
    expect(await load({ os: 'ios' }).mod.checkForUpdate()).toBe('unsupported');
    const none = load();
    none.serviceWorker.getRegistration = async () => undefined;
    expect(await none.mod.checkForUpdate()).toBe('unsupported');
  });

  it('ne prend pas la première installation pour une mise à jour', async () => {
    const { mod } = load({ controller: null, reg: { waiting: makeWorker('installed') } });
    await mod.checkForUpdate();
    expect(mod.getUpdateState().waiting).toBe(false);
  });
});

describe('application', () => {
  it('active la version en attente puis recharge au changement de contrôleur', async () => {
    const waiting = makeWorker('installed');
    const { mod, handlers, reload, store } = load({ reg: { waiting } });
    mod.startUpdateWatch();
    await jest.advanceTimersByTimeAsync(0);
    mod.applyUpdate();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(store.has('athly:update:applied')).toBe(true);
    expect(reload).not.toHaveBeenCalled();
    handlers.controllerchange();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('recharge quand même si le contrôleur ne change pas', async () => {
    const { mod, reload } = load({ reg: { waiting: makeWorker('installed') } });
    await mod.checkForUpdate();
    mod.applyUpdate();
    jest.advanceTimersByTime(4000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('recharge tout de suite sans version en attente', () => {
    const { mod, reload } = load();
    mod.applyUpdate();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('surveillance', () => {
  it('demande un rechargement quand une autre fenêtre a fait la mise à jour', () => {
    const { mod, handlers, reload } = load();
    mod.startUpdateWatch();
    handlers.controllerchange();
    expect(mod.getUpdateState().reloadNeeded).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it('confirme la mise à jour pendant quelques secondes', () => {
    const { mod } = load({ applied: String(Date.now()) });
    mod.startUpdateWatch();
    expect(mod.getUpdateState().justUpdated).toBe(true);
    jest.advanceTimersByTime(8000);
    expect(mod.getUpdateState().justUpdated).toBe(false);
  });

  it('vérifie au retour dans l\'app, au plus une fois toutes les 5 minutes', async () => {
    const { mod, handlers, registration } = load();
    mod.startUpdateWatch();
    handlers.visibilitychange();
    await jest.advanceTimersByTimeAsync(0);
    handlers.visibilitychange();
    await jest.advanceTimersByTimeAsync(0);
    expect(registration.update).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(30 * 60 * 1000);
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it('lit l\'identifiant du build', () => {
    expect(load().mod.getRunningBuild()).toBe('build-1');
  });
});
