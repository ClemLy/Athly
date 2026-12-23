jest.mock('../../api/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../utils/authStorage', () => ({ saveToken: jest.fn(), removeToken: jest.fn() }));

import API from '../../api/api';
import { saveToken, removeToken } from '../../utils/authStorage';
import * as auth from '../auth.service';
import * as debug from '../debug.service';
import * as inventory from '../inventory.service';
import * as lobby from '../lobby.service';
import * as moderation from '../moderation.service';
import * as onboarding from '../onboarding.service';
import * as profile from '../profile.service';
import * as reward from '../reward.service';
import * as social from '../social.service';
import * as title from '../title.service';
import * as weight from '../weight.service';
import * as workouts from '../workouts.service';

beforeEach(() => {
  jest.clearAllMocks();
  Object.values(API).forEach((m) => m.mockResolvedValue({ data: { ok: true } }));
});

// [appel, méthode, adresse, corps envoyé]
const CALLS = [
  [() => auth.verifyEmail('a@b.fr', '123456'), 'post', '/auth/verify-email', { email: 'a@b.fr', code: '123456' }],
  [() => auth.resendVerificationEmail('a@b.fr'), 'post', '/auth/resend-verification', { email: 'a@b.fr' }],
  [() => auth.forgotPassword('a@b.fr'), 'post', '/auth/forgot-password', { email: 'a@b.fr' }],
  [() => auth.resetPassword('a@b.fr', '123456', 'x'), 'post', '/auth/reset-password', { email: 'a@b.fr', code: '123456', newPassword: 'x' }],
  [() => auth.deleteAccount(), 'delete', '/users/delete-account'],

  [() => profile.updateMyProfile({ taille: 168 }), 'put', '/users/me', { taille: 168 }],
  [() => profile.deleteHealthData(), 'delete', '/users/me/health'],
  [() => profile.exportMyData(), 'get', '/users/me/export'],
  [() => profile.updateEquippedFrame('hex', 'iron'), 'put', '/users/me/frame', { shapeId: 'hex', colorId: 'iron' }],
  [() => profile.updateShowcase(['ignition']), 'put', '/users/me/showcase', { achievementIds: ['ignition'] }],
  [() => profile.updateRecordsShowcase(['Squat']), 'put', '/users/me/records-showcase', { exerciseNames: ['Squat'] }],
  [() => profile.registerPushToken(null), 'put', '/users/me/push-token', { pushToken: null }],
  [() => onboarding.completeOnboarding(), 'post', '/users/me/complete-onboarding'],
  [() => title.getTitles(), 'get', '/profile/titles'],
  [() => title.equipTitle(null), 'post', '/profile/equip-title', { titleId: null }],

  [() => weight.getWeightHistory(), 'get', '/weight/history'],
  [() => weight.logWeight(62), 'post', '/weight', { weight: 62 }],
  [() => weight.logWeight(62, { date: '2026-12-01', healthConsent: true }), 'post', '/weight', { weight: 62, date: '2026-12-01', healthConsent: true }],

  [() => inventory.openChest(), 'post', '/inventory/chest/open'],
  [() => inventory.useItem('DOUBLE_XP'), 'post', '/inventory/item/use', { itemType: 'DOUBLE_XP' }],
  [() => inventory.claimUniqueItem('THEME'), 'post', '/inventory/claim', { itemType: 'THEME' }],

  [() => reward.setBirthdate('2000-01-01'), 'post', '/rewards/birthdate', { birthdate: '2000-01-01' }],
  [() => reward.checkBirthday(), 'post', '/rewards/birthday/check'],
  [() => reward.getAchievements(), 'get', '/rewards/achievements'],
  [() => reward.syncLocalAchievements(['a']), 'put', '/rewards/achievements/sync', { ids: ['a'] }],

  [() => moderation.getBlockedUsers(), 'get', '/moderation/blocks'],
  [() => moderation.blockUser('U1'), 'post', '/moderation/blocks', { userId: 'U1' }],
  [() => moderation.unblockUser('U1'), 'delete', '/moderation/blocks/U1'],
  [() => moderation.reportUser('U1', 'triche', ' texte '), 'post', '/moderation/reports', { userId: 'U1', reason: 'triche', text: 'texte' }],

  [() => lobby.createLobby(), 'post', '/lobby/create'],
  [() => lobby.getLobby('L1'), 'get', '/lobby/L1'],
  [() => lobby.inviteToLobby('L1', 'F1'), 'post', '/lobby/L1/invite', { friendId: 'F1' }],
  [() => lobby.joinLobby('L1'), 'post', '/lobby/L1/join'],
  [() => lobby.readyLobby('L1'), 'post', '/lobby/L1/ready'],
  [() => lobby.unreadyLobby('L1'), 'post', '/lobby/L1/unready'],
  [() => lobby.finishLobby('L1'), 'post', '/lobby/L1/finish'],
  [() => lobby.leaveLobby('L1'), 'post', '/lobby/L1/leave'],
  [() => lobby.getLobbyInvites(), 'get', '/lobby/invites'],
  [() => lobby.declineLobbyInvite('L1'), 'post', '/lobby/L1/decline'],

  [() => social.searchUsers('Clé #12&x'), 'get', '/friends/search?q=Cl%C3%A9%20%2312%26x'],
  [() => social.sendFriendRequest('F1'), 'post', '/friends/request', { friendId: 'F1' }],
  [() => social.acceptFriendRequest('R1'), 'put', '/friends/accept/R1'],
  [() => social.declineFriendRequest('R1'), 'put', '/friends/decline/R1'],
  [() => social.cancelFriendRequest('R1'), 'delete', '/friends/request/R1'],
  [() => social.removeFriend('R1'), 'delete', '/friends/R1'],
  [() => social.getFriendsList(), 'get', '/friends/list'],
  [() => social.getPendingRequests(), 'get', '/friends/pending'],
  [() => social.getFriendProfile('F1'), 'get', '/friends/profile/F1'],
  [() => social.getLeaderboard(), 'get', '/friends/leaderboard'],
  [() => social.getLeaderboard('week'), 'get', '/friends/leaderboard?period=week'],
  [() => social.getExerciseLeaderboard('Développé couché'), 'get', '/exercises/leaderboard?exercise=D%C3%A9velopp%C3%A9%20couch%C3%A9'],
  [() => social.getMyRecords(), 'get', '/exercises/my-records'],
  [() => social.getMyGroup(), 'get', '/groups/my-group'],
  [() => social.inviteToGroup(['F1'], 'Team'), 'post', '/groups/invite', { friendIds: ['F1'], name: 'Team' }],
  [() => social.respondToGroupInvite('G1', false), 'put', '/groups/respond/G1', { accept: false }],
  [() => social.shakeMember('G1', 'F1'), 'post', '/groups/G1/shake/F1'],
  [() => social.checkGroupStreak('G1'), 'post', '/groups/G1/check-streak'],
  [() => social.leaveGroup(), 'post', '/groups/leave'],
  [() => social.getActivityFeed(), 'get', '/activity/feed'],
  [() => social.reactToActivityEvent('E1', 'flame'), 'post', '/activity/E1/react', { emoji: 'flame' }],
  [() => social.claimReferral('ATH-1'), 'post', '/referral/claim', { code: 'ATH-1' }],

  [() => debug.syncBackendLevel(5), 'post', '/debug/sync-level', { level: 5 }],
  [() => debug.giveChests(), 'post', '/debug/godmode/give-chests', { amount: 1 }],
  [() => debug.generateMockSocial(), 'post', '/debug/godmode/mock-social'],
  [() => debug.giveAllItems(), 'post', '/debug/godmode/give-all-items'],
  [() => debug.simulateChestsOpened(), 'post', '/debug/godmode/simulate-chests-opened', { amount: 1 }],
  [() => debug.simulateReferral(), 'post', '/debug/godmode/simulate-referral'],
  [() => debug.simulateBirthday(), 'post', '/debug/godmode/simulate-birthday'],
  [() => debug.simulateGroup(), 'post', '/debug/godmode/simulate-group'],
  [() => debug.simulateActivityEvent('pr_broken'), 'post', '/debug/godmode/simulate-activity-event', { type: 'pr_broken' }],
  [() => debug.simulateActivityEvent(), 'post', '/debug/godmode/simulate-activity-event', {}],
  [() => debug.simulateStreakBreak(), 'post', '/debug/godmode/simulate-streak-break'],
  [() => debug.simulateShakeSelf(), 'post', '/debug/godmode/simulate-shake-self'],
  [() => debug.simulateSearchableFriend(), 'post', '/debug/godmode/simulate-searchable-friend'],
  [() => debug.simulateLobbyInvite(), 'post', '/debug/godmode/simulate-lobby-invite'],
  [() => debug.giveAllTitles(), 'post', '/debug/godmode/give-all-titles'],
].map(([call, method, url, body]) => ({ call, method, url, body }));

it.each(CALLS)('$method $url', async ({ call, method, url, body }) => {
  await expect(call()).resolves.toEqual({ ok: true });
  expect(API[method].mock.calls).toEqual([body === undefined ? [url] : [url, body]]);
});

describe('connexion', () => {
  it.each([
    ['login', () => auth.login('a@b.fr', 'x')],
    ['register', () => auth.register({ email: 'a@b.fr' })],
    ['googleLogin', () => auth.googleLogin('idToken')],
  ])('%s enregistre le jeton reçu', async (_, call) => {
    API.post.mockResolvedValue({ data: { token: 'jeton' } });
    await expect(call()).resolves.toEqual({ token: 'jeton' });
    expect(saveToken).toHaveBeenCalledWith('jeton');
  });

  it("n'enregistre rien quand le compte reste à vérifier", async () => {
    API.post.mockResolvedValue({ data: { needsVerification: true } });
    await auth.register({ email: 'a@b.fr' });
    expect(saveToken).not.toHaveBeenCalled();
  });

  it('la déconnexion retire le jeton', async () => {
    await auth.logout();
    expect(removeToken).toHaveBeenCalled();
  });
});

describe('séances', () => {
  const draft = { exercises: [], notes: '' };

  it('crée un brouillon et renvoie la séance du serveur', async () => {
    API.post.mockResolvedValue({ data: { workout: { _id: 'W1' } } });
    await expect(workouts.createWorkoutDraft({ name: 'Push', ...draft })).resolves.toEqual({ _id: 'W1' });
    expect(API.post).toHaveBeenCalledWith('/workouts/draft', { name: 'Push', ...draft, status: 'draft' });
  });

  it('renvoie null quand le serveur ne donne pas de séance', async () => {
    API.post.mockResolvedValue({ data: {} });
    await expect(workouts.createWorkoutDraft({ name: 'Push', ...draft })).resolves.toBeNull();
  });

  it('met à jour, finalise puis termine', async () => {
    await workouts.updateWorkoutDraft('W1', { ...draft, durationSeconds: 60 });
    expect(API.patch).toHaveBeenCalledWith('/workouts/W1/draft', { ...draft, durationSeconds: 60 });
    await expect(workouts.finalizeWorkout('W1', { notes: '' })).resolves.toEqual({ ok: true });
    await workouts.completeWorkout('W1');
    expect(API.post.mock.calls).toEqual([['/workouts/W1/finalize', { notes: '' }], ['/workouts/W1/complete']]);
  });
});

it("les chances d'un coffre font 100 %", () => {
  expect(inventory.CHEST_ODDS.reduce((n, o) => n + o.pct, 0)).toBe(100);
});
