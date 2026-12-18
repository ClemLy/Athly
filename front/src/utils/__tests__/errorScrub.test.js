import { scrubEvent, scrubText, cleanPath } from '../errorScrub';

// Remontée des erreurs (#63) : nettoyage des rapports du front avant envoi.
const rawEvent = () => ({
  event_id: 'abc',
  timestamp: 1700000000,
  platform: 'javascript',
  level: 'error',
  release: '1.0.0',
  environment: 'staging',
  user: { id: '64b7f0c2a1b2c3d4e5f60718', email: 'jean.dupont@exemple.fr', username: 'JeanD', ip_address: '{{auto}}' },
  request: {
    url: 'https://athly.exemple.fr/profil/64b7f0c2a1b2c3d4e5f60718?email=jean.dupont@exemple.fr#token=eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig',
    headers: { Referer: 'https://athly.exemple.fr/?email=jean.dupont@exemple.fr', 'User-Agent': 'Mozilla/5.0', Cookie: 'sid=secret' },
  },
  breadcrumbs: [{ category: 'ui.click', message: 'bouton Envoyer' }],
  extra: { config: { headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig' }, data: '{"email":"jean.dupont@exemple.fr"}' } },
  contexts: { browser: { name: 'Chrome' } },
  tags: { method: 'render', autre: 'x' },
  exception: {
    values: [{
      type: 'Error',
      value: 'Connexion refusée pour jean.dupont@exemple.fr',
      mechanism: { type: 'onerror', data: { email: 'jean.dupont@exemple.fr' } },
      stacktrace: {
        frames: [{
          filename: 'https://athly.exemple.fr/_expo/static/js/web/entry-abc123.js',
          function: 'onSubmit', lineno: 12, colno: 3, in_app: true,
          vars: { password: 'MotDePasse123!' },
        }],
      },
    }],
  },
});

describe('errorScrub (front)', () => {
  it('ne garde que le type, la pile, la page sans paramètres et la méthode', () => {
    const out = scrubEvent(rawEvent());
    const text = JSON.stringify(out);

    expect(out).not.toHaveProperty('user');
    expect(out).not.toHaveProperty('breadcrumbs');
    expect(out).not.toHaveProperty('extra');
    expect(out).not.toHaveProperty('contexts');
    expect(out.request).toEqual({ url: '/profil/:id' });
    expect(out.tags).toEqual({ method: 'render' });
    expect(out.release).toBe('1.0.0');
    expect(out.exception.values[0].type).toBe('Error');
    expect(out.exception.values[0].value).toBe('Connexion refusée pour [email]');
    expect(out.exception.values[0].stacktrace.frames[0]).toEqual({
      filename: 'web/entry-abc123.js', function: 'onSubmit', lineno: 12, colno: 3, in_app: true,
    });

    for (const secret of ['jean.dupont', 'JeanD', 'MotDePasse123', 'eyJhbGci', 'sid=secret', '64b7f0c2a1b2c3d4e5f60718', 'Mozilla']) {
      expect(text).not.toContain(secret);
    }
  });

  it('masque un e-mail, un en-tête Authorization et un JWT dans un message', () => {
    expect(scrubText('échec pour a.b@exemple.fr')).toBe('échec pour [email]');
    expect(scrubText('Authorization: Bearer abc.def.ghi')).not.toContain('abc.def');
    expect(scrubText('jeton eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig')).toBe('jeton [jeton]');
  });

  it('masque le corps d\'une requête sérialisé dans un message', () => {
    expect(scrubText('{"email":"a@b.fr","password":"x"} refusé')).toBe('{"email":[masqué],"password":[masqué]} refusé');
  });

  it('retire les paramètres, le fragment et les identifiants d\'une adresse', () => {
    expect(cleanPath('https://exemple.fr/amis?q=jean#t')).toBe('/amis');
    expect(cleanPath('/seance/64b7f0c2a1b2c3d4e5f60718')).toBe('/seance/:id');
  });

  it('supporte un rapport sans exception ni requête', () => {
    expect(scrubEvent({ message: 'écrit à a@b.fr', user: { email: 'a@b.fr' } })).toEqual({ message: 'écrit à [email]' });
  });
});
