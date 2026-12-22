const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

const load = (os) => {
  let mod;
  const secure = memory();
  global.localStorage = memory();
  global.sessionStorage = memory();
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    jest.doMock('@env', () => ({ TOKEN_KEY: 'jeton-test' }), { virtual: true });
    jest.doMock('expo-secure-store', () => ({
      getItemAsync: async (k) => secure.getItem(k),
      setItemAsync: async (k, v) => secure.setItem(k, v),
      deleteItemAsync: async (k) => secure.removeItem(k),
    }));
    mod = require('../authStorage');
  });
  return { mod, secure };
};

const saved = ['localStorage', 'sessionStorage'].map((k) => [k, Object.getOwnPropertyDescriptor(global, k)]);
beforeAll(() => saved.forEach(([k]) => Object.defineProperty(global, k, { value: null, writable: true, configurable: true })));
afterAll(() => saved.forEach(([k, d]) => { delete global[k]; if (d) Object.defineProperty(global, k, d); }));

describe('web', () => {
  it('« Rester connecté » garde le jeton après la fermeture', async () => {
    const { mod } = load('web');
    await mod.saveToken('A');
    expect(localStorage.getItem('jeton-test')).toBe('A');
    expect(sessionStorage.getItem('jeton-test')).toBeNull();
    expect(await mod.getToken()).toBe('A');
  });

  it('sans la case, le jeton ne vit que dans l\'onglet et remplace l\'ancien', async () => {
    const { mod } = load('web');
    await mod.saveToken('A');
    await mod.saveToken('B', { sessionOnly: true });
    expect(localStorage.getItem('jeton-test')).toBeNull();
    expect(await mod.getToken()).toBe('B');
  });

  it('la déconnexion vide les deux emplacements', async () => {
    const { mod } = load('web');
    await mod.saveToken('A');
    sessionStorage.setItem('jeton-test', 'B');
    await mod.removeToken();
    expect(await mod.getToken()).toBeNull();
  });
});

it('iOS et Android passent par le stockage sécurisé', async () => {
  const { mod, secure } = load('ios');
  await mod.saveToken('A');
  expect(secure.getItem('jeton-test')).toBe('A');
  expect(localStorage.getItem('jeton-test')).toBeNull();
  expect(await mod.getToken()).toBe('A');
  await mod.removeToken();
  expect(await mod.getToken()).toBeNull();
});

it.each(['web', 'android'])('session courte sur %s', async (os) => {
  const { mod } = load(os);
  expect(await mod.getSessionOnly()).toBe(false);
  await mod.setSessionOnly(true);
  expect(await mod.getSessionOnly()).toBe(true);
  await mod.setSessionOnly(false);
  expect(await mod.getSessionOnly()).toBe(false);
});
