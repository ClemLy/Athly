import { FEATURES } from '../features';

// Liste figée : activer une fonctionnalité demande de modifier ce test.
describe('fonctionnalités masquées', () => {
  it('fige l\'état des drapeaux', () => {
    expect(FEATURES).toEqual({
      googleSignIn: false,
      unitSettings: false,
      webNotificationsNotice: true,
    });
  });
});
