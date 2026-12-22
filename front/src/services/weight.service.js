import API from '../api/api';

// ─── Suivi de poids (Section VI) ──────────────────────────────────────────────

export async function getWeightHistory() {
  const res = await API.get('/weight/history');
  return res.data;
}

// `date` optionnelle (ISO string) — permet une saisie rétroactive depuis la
// modale de rappel hebdomadaire sans forcer "aujourd'hui".
export async function logWeight(weight, { date, healthConsent } = {}) {
  const res = await API.post('/weight', { weight, ...(date && { date }), ...(healthConsent && { healthConsent }) });
  return res.data;
}
