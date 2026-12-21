// Textes et règles de l'écran de vérification de l'adresse (#195).

// Validité du code, alignée sur CODE_TTL_VERIFY du back.
export const CODE_VALIDITY_MINUTES = 30;

// Délai avant de pouvoir redemander un code, aligné sur l'anti-spam du back.
export const RESEND_DELAY_SECONDS = 60;

export const MAIL_NOT_SENT_MESSAGE = 'Le courrier n\'a pas pu être envoyé, réessaie dans un instant.';

export const NOTHING_RECEIVED_TIPS = [
  'Regarde dans le dossier des courriers indésirables.',
  'Attends quelques minutes, le courrier peut mettre un peu de temps.',
  'Vérifie que l\'adresse affichée est la bonne.',
];

export function validityText(minutes = CODE_VALIDITY_MINUTES) {
  return `Le code est valable ${minutes} minutes.`;
}

/**
 * Le back n'ajoute emailSent que lorsqu'il sait l'envoi en échec (sauf à
 * l'inscription, où il vaut aussi true). Seul false déclenche le message.
 * @param {{ emailSent?: boolean } | null | undefined} response
 * @returns {boolean}
 */
export function mailNotSent(response) {
  return response?.emailSent === false;
}

/**
 * @param {number} secondsLeft
 * @returns {{ label: string, a11y: string, disabled: boolean }}
 */
export function resendButtonState(secondsLeft) {
  if (secondsLeft > 0) {
    return {
      label: `Renvoyer le code dans ${secondsLeft} s`,
      a11y: `Renvoyer le code, disponible dans ${secondsLeft} secondes`,
      disabled: true,
    };
  }
  return { label: 'Renvoyer le code', a11y: 'Renvoyer le code', disabled: false };
}
