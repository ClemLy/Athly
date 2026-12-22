// Le poids, la taille, l'âge et le sexe demandent un accord séparé des
// conditions d'utilisation (mêmes champs que back/utils/healthConsent.js).
const HEALTH_FIELDS = ['poids', 'poidsCible', 'taille', 'age', 'sexe'];

export const HEALTH_CONSENT_TEXT = "J'accepte qu'Athly enregistre mes données physiques (poids, poids cible, taille, sexe) pour afficher mon profil et suivre mon poids. Mes amis ne les voient pas. Je peux les effacer et retirer cet accord dans les réglages.";

export const hasHealthConsent = (user) => Boolean(user?.healthConsentAt);

export const needsHealthConsent = (payload, user) => !hasHealthConsent(user)
  && HEALTH_FIELDS.some((key) => payload[key] != null);

// Garde les effacements (null) : ils ne demandent pas d'accord.
export const withoutHealthData = (payload) => Object.fromEntries(
  Object.entries(payload).filter(([key, value]) => value === null || !HEALTH_FIELDS.includes(key)),
);
