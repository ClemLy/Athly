import { createSessionClock } from '../sessionClock';

// #135 : le chrono est calculé depuis l'heure de début, mais la valeur lue par
// l'écran vient du dernier tick. Quand les minuteurs sont suspendus (onglet en
// arrière-plan, navigateur intégré), ce dernier tick est en retard.
describe('createSessionClock', () => {
  let startedAt;
  let ticks;
  let clock;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-17T10:00:00Z'));
    startedAt = Date.now();
    ticks = [];
    clock = createSessionClock({ getStartedAt: () => startedAt, onTick: (s) => ticks.push(s) });
    clock.start();
  });

  afterEach(() => {
    clock.stop();
    jest.useRealTimers();
  });

  const last = () => ticks[ticks.length - 1];

  it('avance d\'une seconde par tick en fonctionnement normal', () => {
    jest.advanceTimersByTime(120000);
    expect(last()).toBe(120);
    expect(clock.read()).toBe(120);
  });

  it('minuteurs suspendus : le dernier tick reste en retard, la lecture directe est exacte', () => {
    jest.advanceTimersByTime(60000);
    jest.setSystemTime(Date.now() + 10 * 60 * 1000);
    expect(last()).toBe(60);
    expect(clock.read()).toBe(660);
  });

  it('reprise : le tick suivant rattrape le retard en une fois', () => {
    jest.advanceTimersByTime(60000);
    jest.setSystemTime(Date.now() + 10 * 60 * 1000);
    jest.advanceTimersByTime(1000);
    expect(last()).toBe(661);
  });

  it('tick() manuel met la valeur à jour sans attendre le minuteur', () => {
    jest.advanceTimersByTime(60000);
    jest.setSystemTime(Date.now() + 5 * 60 * 1000);
    clock.tick();
    expect(last()).toBe(360);
  });

  it('séance reprise : part de l\'heure de début sauvegardée', () => {
    clock.stop();
    startedAt = Date.now() - 20 * 60 * 1000;
    ticks = [];
    clock = createSessionClock({ getStartedAt: () => startedAt, onTick: (s) => ticks.push(s) });
    clock.start();
    expect(last()).toBe(1200);
  });

  it('sans heure de début connue : part du démarrage du chrono', () => {
    clock.stop();
    ticks = [];
    clock = createSessionClock({ getStartedAt: () => null, onTick: (s) => ticks.push(s) });
    clock.start();
    jest.advanceTimersByTime(30000);
    expect(last()).toBe(30);
  });

  it('arrêté : plus aucun tick', () => {
    jest.advanceTimersByTime(5000);
    clock.stop();
    const n = ticks.length;
    jest.advanceTimersByTime(5000);
    expect(ticks.length).toBe(n);
  });

  it('ne renvoie jamais de durée négative si l\'horloge recule', () => {
    jest.setSystemTime(startedAt - 5000);
    expect(clock.read()).toBe(0);
  });
});
