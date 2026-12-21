const {
  CODE_VALIDITY_MINUTES,
  RESEND_DELAY_SECONDS,
  validityText,
  mailNotSent,
  resendButtonState,
} = require('../verificationMail');

describe('verificationMail', () => {
  it('annonce la validité de 30 minutes du code', () => {
    expect(CODE_VALIDITY_MINUTES).toBe(30);
    expect(validityText()).toBe('Le code est valable 30 minutes.');
  });

  it('attend 60 secondes avant le renvoi, comme le serveur', () => {
    expect(RESEND_DELAY_SECONDS).toBe(60);
  });

  it('ne signale un échec que si emailSent vaut false', () => {
    expect(mailNotSent({ emailSent: false })).toBe(true);
    expect(mailNotSent({ emailSent: true })).toBe(false);
    expect(mailNotSent({ message: 'ok' })).toBe(false);
    expect(mailNotSent(undefined)).toBe(false);
    expect(mailNotSent(null)).toBe(false);
  });

  it('désactive le bouton de renvoi pendant le compte à rebours', () => {
    expect(resendButtonState(42)).toEqual({
      label: 'Renvoyer le code dans 42 s',
      a11y: 'Renvoyer le code, disponible dans 42 secondes',
      disabled: true,
    });
    expect(resendButtonState(0)).toEqual({ label: 'Renvoyer le code', a11y: 'Renvoyer le code', disabled: false });
  });
});
