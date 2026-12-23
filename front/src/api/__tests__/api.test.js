jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));
jest.mock('@env', () => ({ API_URL: 'http://api.exemple/api' }), { virtual: true });
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../utils/authStorage', () => ({ getToken: jest.fn(), removeToken: jest.fn() }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import API, { purgeApiCache, setSignOutCallback, SESSION_EXPIRED_MSG } from '../api';
import { getToken, removeToken } from '../../utils/authStorage';

const signOut = jest.fn();
let sent;

const reply = (status, data = {}) => {
  API.defaults.adapter = async (config) => {
    sent = config;
    const response = { status, statusText: '', data, headers: {}, config };
    if (status < 400) return response;
    throw Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, config, response, request: {} });
  };
};
const offline = () => {
  API.defaults.adapter = async (config) => {
    throw Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', config, request: {} });
  };
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  getToken.mockResolvedValue('jeton-A');
  setSignOutCallback(signOut);
});

describe('jeton', () => {
  it('accompagne chaque requête', async () => {
    reply(200);
    await API.get('/users/me');
    expect(sent.headers.Authorization).toBe('Bearer jeton-A');
  });

  it("n'est pas attendu sur une route de connexion", async () => {
    getToken.mockResolvedValue(null);
    reply(200);
    await API.post('/auth/login', {});
    expect(getToken).toHaveBeenCalledTimes(1);
    expect(sent.headers.Authorization).toBeUndefined();
  });

  it("est attendu un court instant quand il n'est pas encore écrit", async () => {
    getToken.mockResolvedValueOnce(null).mockResolvedValue('jeton-B');
    reply(200);
    await API.get('/users/me');
    expect(sent.headers.Authorization).toBe('Bearer jeton-B');
  });
});

describe('session expirée', () => {
  it('retire le jeton refusé et déconnecte', async () => {
    reply(401, { code: 'SESSION_EXPIRED' });
    await expect(API.get('/users/me')).rejects.toMatchObject({
      status: 401, isSessionExpired: true, userMessage: SESSION_EXPIRED_MSG,
    });
    expect(removeToken).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("garde la séance en cours enregistrée sur l'appareil", async () => {
    await AsyncStorage.setItem('athly:workout:inprogress:v1', '{"state":{}}');
    setSignOutCallback(purgeApiCache);
    reply(401);
    await expect(API.get('/users/me')).rejects.toMatchObject({ isSessionExpired: true });
    expect(await AsyncStorage.getItem('athly:workout:inprogress:v1')).toBe('{"state":{}}');
  });

  it("ne déconnecte pas une session ouverte après l'envoi de la requête", async () => {
    getToken.mockResolvedValueOnce('ancien-jeton').mockResolvedValue('nouveau-jeton');
    reply(401);
    await expect(API.get('/users/me')).rejects.toMatchObject({ status: 401 });
    expect(removeToken).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('ne concerne pas un mauvais mot de passe', async () => {
    reply(401);
    const err = await API.post('/auth/login', {}).catch((e) => e);
    expect(err.status).toBe(401);
    expect(err.isSessionExpired).toBeUndefined();
    expect(signOut).not.toHaveBeenCalled();
  });
});

describe('réseau coupé', () => {
  it('ressert la dernière réponse connue', async () => {
    reply(200, { pseudo: 'Essai' });
    await API.get('/users/me');
    offline();
    await expect(API.get('/users/me')).resolves.toMatchObject({ data: { pseudo: 'Essai' }, fromCache: true });
  });

  it('rejette une lecture jamais faite et toute écriture', async () => {
    offline();
    await expect(API.get('/inconnu')).rejects.toMatchObject({ network: true });
    await expect(API.post('/weight', {})).rejects.toMatchObject({ network: true });
  });

  it.each(['/cloud/logs', '/users/me/export'])('ne met jamais en cache %s', async (url) => {
    reply(200, { items: [] });
    await API.get(url);
    offline();
    await expect(API.get(url)).rejects.toMatchObject({ network: true });
  });

  it('ne ressert rien après la purge de déconnexion', async () => {
    reply(200, { pseudo: 'Essai' });
    await API.get('/users/me');
    await AsyncStorage.setItem('athly:unit:weight:v1', 'kg');
    await purgeApiCache();
    offline();
    await expect(API.get('/users/me')).rejects.toMatchObject({ network: true });
    expect(await AsyncStorage.getItem('athly:unit:weight:v1')).toBe('kg');
  });
});

it('donne un message lisible pour une erreur du serveur', async () => {
  reply(500);
  const err = await API.get('/users/me').catch((e) => e);
  expect(err.status).toBe(500);
  expect(err.userMessage).toEqual(expect.any(String));
  expect(err.userMessage).not.toMatch(/500|HTTP/);
});
