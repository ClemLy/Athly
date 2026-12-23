/**
 * Avancement du jour d'un groupe de streak. Le serveur ne donne pas l'activité
 * d'un compte bloqué (weatherStatus null) : ce membre n'est ni compté ni nommé,
 * et le serveur décide au moment de valider.
 */
export function groupToday(members = [], myId) {
  const visible = members.filter((m) => m.weatherStatus !== null);
  const missing = visible.filter((m) => m.weatherStatus !== 'done');
  return {
    visible,
    hasHidden: visible.length < members.length,
    doneCount: visible.length - missing.length,
    allDone: visible.length > 0 && missing.length === 0,
    missing: missing.map((m) => (myId && m._id === myId ? 'toi' : m.pseudo)),
  };
}
