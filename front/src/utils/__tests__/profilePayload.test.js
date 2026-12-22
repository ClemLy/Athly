import { buildProfilePayload } from '../profilePayload';
import { needsHealthConsent, withoutHealthData } from '../healthConsent';

const VIDE = { pseudo: 'Alice', poids: '', poidsCible: '', taille: '', sexe: '', objectif: '', niveauSportif: '', rythme: '' };

describe('buildProfilePayload', () => {
  it('convertit les valeurs saisies', () => {
    expect(buildProfilePayload({
      ...VIDE, pseudo: ' Alice ', poids: '61,5', taille: '168', rythme: '3', objectif: 'Prise de masse', sexe: 'F',
    })).toEqual({ pseudo: 'Alice', poids: 61.5, taille: 168, rythme: 3, objectif: 'prise de masse', sexe: 'F' });
  });

  it('envoie null pour une valeur effacée', () => {
    expect(buildProfilePayload(VIDE, { poids: 61, poidsCible: 58, taille: 168, rythme: 3 }))
      .toEqual({ pseudo: 'Alice', poids: null, poidsCible: null, taille: null, rythme: null });
  });

  it("n'envoie pas un champ qui n'a jamais été renseigné", () => {
    expect(buildProfilePayload(VIDE, null)).toEqual({ pseudo: 'Alice' });
  });

  it("n'envoie pas les données physiques inchangées", () => {
    const user = { poids: 61.5, taille: 168, sexe: 'F' };
    const form = { ...VIDE, pseudo: 'Alicia', poids: '61.5', taille: '168', sexe: 'F' };
    expect(buildProfilePayload(form, user)).toEqual({ pseudo: 'Alicia' });
  });
});

describe('accord pour les données physiques', () => {
  it('est demandé pour une valeur physique, une seule fois', () => {
    expect(needsHealthConsent({ pseudo: 'Alice', poids: 61 }, {})).toBe(true);
    expect(needsHealthConsent({ poids: 61 }, { healthConsentAt: '2026-12-22T10:00:00.000Z' })).toBe(false);
  });

  it("n'est pas demandé pour le reste du profil ni pour un effacement", () => {
    expect(needsHealthConsent({ pseudo: 'Alice', rythme: 3, objectif: 'force' }, {})).toBe(false);
    expect(needsHealthConsent({ poids: null, taille: null }, {})).toBe(false);
  });

  it('un refus garde le reste du profil et les effacements', () => {
    expect(withoutHealthData({ pseudo: 'Alice', rythme: 3, poids: 61, sexe: 'F', taille: null }))
      .toEqual({ pseudo: 'Alice', rythme: 3, taille: null });
  });
});
