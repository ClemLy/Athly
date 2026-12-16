const { resolveApiConfig, MISSING_API_URL_MESSAGE } = require('../apiConfig');

describe('resolveApiConfig', () => {
  it('signale une erreur en production sans API_URL, sans adresse de repli', () => {
    for (const envUrl of [undefined, '', '   ']) {
      expect(resolveApiConfig({ envUrl, isProduction: true }))
        .toEqual({ baseURL: '', error: MISSING_API_URL_MESSAGE });
    }
  });

  it('reste sans erreur en développement sans API_URL', () => {
    expect(resolveApiConfig({ envUrl: '', isProduction: false }))
      .toEqual({ baseURL: '', error: null });
  });

  it('ajoute le préfixe /api une seule fois', () => {
    for (const envUrl of ['https://api.example.test', 'https://api.example.test/', 'https://api.example.test/api/']) {
      expect(resolveApiConfig({ envUrl, isProduction: true }))
        .toEqual({ baseURL: 'https://api.example.test/api', error: null });
    }
  });
});
