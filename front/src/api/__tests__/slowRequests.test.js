import {
  startTracking, endTracking, resetTracking, subscribeSlowRequests,
  SLOW_REQUEST_MS, PENDING_EXPIRY_MS,
} from '../slowRequests';

describe('suivi des requêtes lentes', () => {
  let slow;
  let unsubscribe;

  beforeEach(() => {
    jest.useFakeTimers();
    resetTracking();
    unsubscribe = subscribeSlowRequests((v) => { slow = v; });
  });

  afterEach(() => {
    unsubscribe();
    resetTracking();
    jest.useRealTimers();
  });

  test('une requête rapide ne déclenche pas le message', () => {
    const id = startTracking();
    jest.advanceTimersByTime(SLOW_REQUEST_MS - 1);
    endTracking(id);
    jest.advanceTimersByTime(SLOW_REQUEST_MS * 2);
    expect(slow).toBe(false);
  });

  test('une requête lente déclenche le message, la réponse le retire', () => {
    const id = startTracking();
    jest.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(slow).toBe(true);
    endTracking(id);
    expect(slow).toBe(false);
  });

  test('une requête qui ne se termine jamais ne garde pas le message après la réponse des autres', () => {
    startTracking(); // jamais terminée
    const answered = startTracking();
    jest.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(slow).toBe(true);
    endTracking(answered);
    expect(slow).toBe(true); // elle compte encore, le délai du client n'est pas écoulé
    jest.advanceTimersByTime(PENDING_EXPIRY_MS);
    expect(slow).toBe(false);
  });

  test('terminer une requête déjà retirée du compte ne change rien', () => {
    const id = startTracking();
    jest.advanceTimersByTime(PENDING_EXPIRY_MS);
    expect(slow).toBe(false);
    expect(() => endTracking(id)).not.toThrow();
    expect(slow).toBe(false);
  });
});
