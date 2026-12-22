const load = ({ os = 'web', dsn = 'https://cle@exemple.invalid/1' } = {}) => {
  let mod; let Sentry;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    jest.doMock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '2.0.0' } } }));
    jest.doMock('@env', () => ({ SENTRY_DSN: dsn, APP_ENV: 'test' }), { virtual: true });
    jest.doMock('@sentry/react', () => ({
      init: jest.fn(), captureException: jest.fn(), withScope: jest.fn((f) => f({ setTag: jest.fn() })),
      globalHandlersIntegration: jest.fn(), linkedErrorsIntegration: jest.fn(), dedupeIntegration: jest.fn(),
    }));
    Sentry = require('@sentry/react');
    mod = require('../errorReporting');
  });
  return { mod, Sentry };
};

it.each([[{ dsn: '' }], [{ os: 'ios' }]])('reste inactif : %j', (options) => {
  const { mod, Sentry } = load(options);
  expect(mod.initErrorReporting()).toBe(false);
  mod.reportRenderError(new Error('x'));
  expect(mod.triggerTestError()).toBe(false);
  expect(Sentry.init).not.toHaveBeenCalled();
  expect(Sentry.captureException).not.toHaveBeenCalled();
});

it('s\'active une fois, sans donnée personnelle ni fil d\'Ariane', () => {
  const { mod, Sentry } = load();
  expect(mod.initErrorReporting()).toBe(true);
  expect(mod.initErrorReporting()).toBe(false);
  expect(mod.isErrorReportingActive()).toBe(true);
  const options = Sentry.init.mock.calls[0][0];
  expect(options).toMatchObject({ sendDefaultPii: false, maxBreadcrumbs: 0, defaultIntegrations: false, environment: 'test' });
  expect(options.beforeBreadcrumb({})).toBeNull();
  const error = new Error('rendu');
  mod.reportRenderError(error);
  expect(Sentry.captureException).toHaveBeenCalledWith(error);
});
