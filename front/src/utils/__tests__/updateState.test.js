const {
  getBannerState, getUpdateDialog, shouldCheck, checkResultMessage, formatVersion, MIN_CHECK_GAP_MS,
} = require('../updateState');
const { classifyDraft, DRAFT_SCHEMA, MAX_RESUME_AGE_MS } = require('../draftGuard');
const { setWorkoutActive, isWorkoutActive, subscribeWorkoutActive } = require('../workoutActivity');

const idle = { waiting: false, reloadNeeded: false, workoutActive: false, justUpdated: false };

describe('getBannerState', () => {
  it('n\'affiche rien sans nouvelle version', () => {
    expect(getBannerState(idle)).toEqual({ kind: null, canApply: false });
  });

  it('propose la mise à jour quand une version est en attente et aucune séance en cours', () => {
    expect(getBannerState({ ...idle, waiting: true })).toEqual({ kind: 'available', canApply: true });
  });

  it('ne propose aucun bouton pendant une séance', () => {
    expect(getBannerState({ ...idle, waiting: true, workoutActive: true })).toEqual({ kind: 'deferred', canApply: false });
    expect(getBannerState({ ...idle, reloadNeeded: true, workoutActive: true })).toEqual({ kind: 'reload-deferred', canApply: false });
  });

  it('demande de recharger quand une autre fenêtre a activé la version', () => {
    expect(getBannerState({ ...idle, reloadNeeded: true })).toEqual({ kind: 'reload', canApply: true });
  });

  it('confirme après la mise à jour, sans bouton', () => {
    expect(getBannerState({ ...idle, justUpdated: true })).toEqual({ kind: 'updated', canApply: false });
  });

  it('une version en attente l\'emporte sur la confirmation', () => {
    expect(getBannerState({ ...idle, waiting: true, justUpdated: true }).kind).toBe('available');
  });
});

describe('getUpdateDialog', () => {
  const dialog = (input, dismissed = null) => getUpdateDialog(getBannerState({ ...idle, ...input }), dismissed);

  it('propose « Mettre à jour » quand une version est prête', () => {
    expect(dialog({ waiting: true })).toMatchObject({ title: 'Nouvelle version disponible', confirmLabel: 'Mettre à jour' });
  });

  it('ne s\'ouvre jamais pendant une séance, puis s\'ouvre à la fin', () => {
    expect(dialog({ waiting: true, workoutActive: true })).toBeNull();
    expect(dialog({ reloadNeeded: true, workoutActive: true })).toBeNull();
    expect(dialog({ waiting: true, workoutActive: false })).not.toBeNull();
  });

  it('reste fermée après « Plus tard », sauf si une autre fenêtre a fait la mise à jour', () => {
    expect(dialog({ waiting: true }, 'available')).toBeNull();
    expect(dialog({ reloadNeeded: true }, 'available')).toMatchObject({ confirmLabel: 'Recharger' });
  });

  it('ne s\'ouvre pas sans version ni pour la confirmation', () => {
    expect(dialog({})).toBeNull();
    expect(dialog({ justUpdated: true })).toBeNull();
  });
});

describe('shouldCheck', () => {
  it('vérifie au premier passage puis au plus toutes les 5 minutes', () => {
    expect(shouldCheck({ now: 1000, lastCheckAt: null })).toBe(true);
    expect(shouldCheck({ now: 1000 + MIN_CHECK_GAP_MS - 1, lastCheckAt: 1000 })).toBe(false);
    expect(shouldCheck({ now: 1000 + MIN_CHECK_GAP_MS, lastCheckAt: 1000 })).toBe(true);
  });
});

describe('textes', () => {
  it('donne un message par résultat de vérification', () => {
    expect(checkResultMessage('available')).toBe('Une nouvelle version est disponible.');
    expect(checkResultMessage('up-to-date')).toBe('Tu as la dernière version.');
    expect(checkResultMessage('error')).toMatch(/Impossible de vérifier/);
    expect(checkResultMessage('unsupported')).toMatch(/toute seule/);
  });

  it('affiche la version avec l\'identifiant du build quand il existe', () => {
    expect(formatVersion('1.0.0', 'a1b2c3d4e5')).toBe('1.0.0 (a1b2c3d4e5)');
    expect(formatVersion('1.0.0', null)).toBe('1.0.0');
  });
});

describe('classifyDraft', () => {
  const now = 1_800_000_000_000;
  const draft = (over = {}) => ({
    schema: DRAFT_SCHEMA, state: { exercises: [{ name: 'Squat' }] }, startedAt: now - 60_000, ...over,
  });

  it('reprend un brouillon valide, avec ou sans numéro de format (anciens brouillons)', () => {
    expect(classifyDraft(draft(), now)).toBe('resume');
    const old = draft(); delete old.schema;
    expect(classifyDraft(old, now)).toBe('resume');
  });

  it('efface un brouillon vide, illisible ou de plus de 12 h', () => {
    expect(classifyDraft(null, now)).toBe('discard');
    expect(classifyDraft(draft({ state: { exercises: [] } }), now)).toBe('discard');
    expect(classifyDraft(draft({ startedAt: now - MAX_RESUME_AGE_MS }), now)).toBe('discard');
  });

  it('ne touche pas à un brouillon écrit par une version plus récente', () => {
    expect(classifyDraft(draft({ schema: DRAFT_SCHEMA + 1 }), now)).toBe('keep');
    expect(classifyDraft(draft({ schema: DRAFT_SCHEMA + 1, startedAt: 0 }), now)).toBe('keep');
  });
});

describe('workoutActivity', () => {
  it('prévient les abonnés seulement quand l\'état change', () => {
    const seen = [];
    const off = subscribeWorkoutActive((v) => seen.push(v));
    setWorkoutActive(true);
    setWorkoutActive(true);
    expect(isWorkoutActive()).toBe(true);
    setWorkoutActive(false);
    off();
    setWorkoutActive(true);
    expect(seen).toEqual([true, false]);
    setWorkoutActive(false);
  });
});
