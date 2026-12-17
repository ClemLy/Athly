// Chrono de séance calculé depuis l'heure de début. `read()` donne la durée
// exacte à l'instant de l'appel ; `onTick` ne reçoit la valeur qu'à chaque tick
// du minuteur, qui peut être suspendu (onglet en arrière-plan, veille).
export function createSessionClock({ getStartedAt, onTick, now = Date.now, intervalMs = 1000 }) {
  let timer = null;
  let localStart = null;

  const read = () => {
    const origin = getStartedAt() || localStart || now();
    return Math.max(0, Math.floor((now() - origin) / 1000));
  };
  const tick = () => onTick(read());

  return {
    read,
    tick,
    start() {
      localStart = now();
      tick();
      timer = setInterval(tick, intervalMs);
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
}
