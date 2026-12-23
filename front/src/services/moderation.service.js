import API from '../api/api';

export const REPORT_TEXT_MAX = 300;

// Mêmes clés que back/models/Report.js.
export const REPORT_REASONS = [
  { id: 'pseudo',      label: 'Pseudo offensant' },
  { id: 'harcelement', label: 'Harcèlement' },
  { id: 'triche',      label: 'Triche' },
  { id: 'autre',       label: 'Autre' },
];

export async function getBlockedUsers() {
  const res = await API.get('/moderation/blocks');
  return res.data;
}

export async function blockUser(userId) {
  const res = await API.post('/moderation/blocks', { userId });
  return res.data;
}

export async function unblockUser(userId) {
  const res = await API.delete(`/moderation/blocks/${userId}`);
  return res.data;
}

export async function reportUser(userId, reason, text = '') {
  const res = await API.post('/moderation/reports', { userId, reason, text: text.trim() });
  return res.data;
}
