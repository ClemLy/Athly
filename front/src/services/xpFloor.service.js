import AsyncStorage from '@react-native-async-storage/async-storage';

// Plancher d'XP du compte, gardé sur l'appareil (propre au compte, voir
// accountScope.service.js) : { done, xpFloor, xpFloorAt }.
const STATE_KEY = 'athly:history:recovery:v1';

/** @returns {Promise<{ done: boolean, xpFloor: number|null, xpFloorAt: string|null }>} */
export async function readFloorState() {
  let saved = null;
  try { saved = JSON.parse((await AsyncStorage.getItem(STATE_KEY)) || 'null'); } catch (_) { /* illisible */ }
  return { done: !!saved?.done, xpFloor: saved?.xpFloor ?? null, xpFloorAt: saved?.xpFloorAt ?? null };
}

export async function writeFloorState(state) {
  try { await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (_) { /* nouvel essai à la prochaine synchronisation */ }
}
