const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');
const CloudItem = require('../models/CloudItem');
const Workout = require('../models/Workout');

// Sauvegarde du compte : historique, séances enregistrées, exercices perso et
// préférences, pour les retrouver sur un nouvel appareil.
describe('Cloud API — sauvegarde du compte', () => {
  let token;
  let otherToken;

  const register = async (pseudo, email) => {
    await request(app).post('/api/auth/register').send({ pseudo, email, password: 'Password123!' });
    await User.updateOne({ email }, { isVerified: true });
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    return res.body.token;
  };

  const log = (id, xp = 120) => ({
    id, date: '2026-10-01T10:00:00.000Z', name: 'Séance Push', xpEarned: xp,
    exercises: [{ name: 'Développé couché', sets: [{ weight: 80, reps: 8, completed: true }] }],
    muscleDistribution: { pectoraux: 640 },
  });

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) await mongoose.connect(process.env.MONGO_URI);
    token = await register('Cloud User', 'cloud@test.fr');
    otherToken = await register('Autre User', 'cloud-autre@test.fr');
  });

  beforeEach(async () => {
    await CloudItem.deleteMany();
    await Workout.deleteMany();
    await User.updateMany({}, { $set: { xp: 0, level: 0, xpFloor: null, xpFloorAt: null } });
  });

  afterAll(async () => {
    await CloudItem.deleteMany();
    await User.deleteMany();
    await mongoose.connection.close();
  });

  const sync = (kind, body, t = token) => request(app)
    .post(`/api/cloud/${kind}/sync`).set('Authorization', `Bearer ${t}`).send(body);
  const list = (kind, t = token) => request(app)
    .get(`/api/cloud/${kind}`).set('Authorization', `Bearer ${t}`);

  it('✅ Sauvegarde puis restitue les séances telles quelles', async () => {
    const res = await sync('logs', { puts: [log('log-a'), log('log-b', 300)] });
    expect(res.statusCode).toBe(200);

    const back = await list('logs');
    expect(back.statusCode).toBe(200);
    const byId = Object.fromEntries(back.body.items.map((i) => [i.id, i]));
    expect(byId['log-b'].data.xpEarned).toBe(300);
    expect(byId['log-a'].data.exercises[0].sets[0].weight).toBe(80);
    expect(byId['log-a'].deleted).toBe(false);
  });

  it('✅ Une modification remplace la version précédente', async () => {
    await sync('savedWorkouts', { puts: [{ id: 'sw-1', name: 'Push A' }] });
    await sync('savedWorkouts', { puts: [{ id: 'sw-1', name: 'Push B' }] });
    const back = await list('savedWorkouts');
    expect(back.body.items).toHaveLength(1);
    expect(back.body.items[0].data.name).toBe('Push B');
  });

  it('✅ Une suppression laisse une trace pour les autres appareils', async () => {
    await sync('logs', { puts: [log('log-a')] });
    await sync('logs', { dels: ['log-a'] });
    const back = await list('logs');
    expect(back.body.items).toEqual([{ id: 'log-a', data: null, deleted: true }]);

    // Restauration explicite (ex : réécrite par un autre appareil)
    await sync('logs', { puts: [log('log-a')] });
    const again = await list('logs');
    expect(again.body.items[0].deleted).toBe(false);
  });

  it("🔒 Chaque compte ne voit que sa propre sauvegarde", async () => {
    await sync('logs', { puts: [log('log-secret')] });
    const other = await list('logs', otherToken);
    expect(other.body.items).toEqual([]);

    // Même id côté autre compte : n'écrase rien chez le premier
    await sync('logs', { puts: [log('log-secret', 1)] }, otherToken);
    const mine = await list('logs');
    expect(mine.body.items[0].data.xpEarned).toBe(120);
  });

  it('❌ 404 pour un type de sauvegarde inconnu', async () => {
    const res = await list('passwords');
    expect(res.statusCode).toBe(404);
  });

  it('❌ 400 si un identifiant est invalide', async () => {
    const res = await sync('logs', { puts: [{ id: '../../etc', name: 'x' }] });
    expect(res.statusCode).toBe(400);
  });

  it('❌ 413 si un élément est trop volumineux', async () => {
    const res = await sync('prefs', { puts: [{ id: 'profileTheme', value: 'x'.repeat(9000) }] });
    expect(res.statusCode).toBe(413);
  });

  it("🔒 Les clés d'opérateur MongoDB sont retirées des données", async () => {
    await sync('logs', { puts: [{ ...log('log-x'), notes: { $gt: '' } }] });
    const back = await list('logs');
    expect(back.body.items[0].data.notes).toEqual({});
  });

  it('❌ 401 sans token', async () => {
    const res = await request(app).get('/api/cloud/logs');
    expect(res.statusCode).toBe(401);
  });

  it('🗑️ La suppression du compte efface sa sauvegarde', async () => {
    const t = await register('Ephemere', 'cloud-delete@test.fr');
    await sync('logs', { puts: [log('log-z')] }, t);
    const userId = (await User.findOne({ email: 'cloud-delete@test.fr' }))._id;
    expect(await CloudItem.countDocuments({ user: userId })).toBe(1);

    const userService = require('../services/user.service');
    await userService.deleteAccount(String(userId));
    expect(await CloudItem.countDocuments({ user: userId })).toBe(0);
  });

  const finished = (userId, minutesAgo, overrides = {}) => Workout.create({
    user: userId, name: 'Séance Push', status: 'completed', durationSeconds: 1800, xpEarned: 200,
    exercises: [{ name: 'Développé couché', targetMuscle: 'Pectoraux', sets: [{ weight: 80, reps: 8, completed: true }] }],
    completedAt: new Date(Date.now() - minutesAgo * 60000),
    ...overrides,
  });

  describe("XP du compte calculée à partir de l'historique sauvegardé", () => {
    const me = () => User.findOne({ email: 'cloud@test.fr' });

    it("l'XP du compte suit les séances sauvegardées, suppressions comprises", async () => {
      await sync('logs', { puts: [log('log-a', 120), log('log-b', 300)] });
      expect((await me()).xp).toBe(420);
      await sync('logs', { dels: ['log-b'] });
      expect((await me()).xp).toBe(120);
    });

    it("ne descend pas sous l'XP connue avant la sauvegarde", async () => {
      await User.updateOne({ email: 'cloud@test.fr' }, { $set: { xp: 5000 } });
      await sync('logs', { puts: [log('log-a', 2500)] });
      expect((await me()).xp).toBe(5000);
    });

    it("le total envoyé par l'app n'est plus pris tel quel une fois le compte sauvegardé", async () => {
      await sync('logs', { puts: [log('log-a', 120)] });
      const res = await request(app).post('/api/users/me/sync-xp').set('Authorization', `Bearer ${token}`).send({ xp: 14000 });
      expect(res.statusCode).toBe(200);
      expect(res.body.xp).toBe(120);
    });

    describe('entrées des outils de test', () => {
      const debugLog = (id, name, xp) => ({ ...log(id, xp), name });

      it("une entrée envoyée par un ancien client n'est ni enregistrée ni comptée", async () => {
        const res = await sync('logs', {
          puts: [log('log-a', 120), debugLog('log-d1', '[DEBUG:XP]', 5000), debugLog('log-d2', '[DEBUG:SESSION]', 150)],
        });
        expect(res.statusCode).toBe(200);
        expect(res.body.saved).toBe(1);
        expect(res.body.ignored).toBe(2);
        expect(await CloudItem.countDocuments({ clientId: { $in: ['log-d1', 'log-d2'] } })).toBe(0);
        expect((await me()).xp).toBe(120);
      });

      it("le marqueur debug est reconnu même avec un autre libellé", async () => {
        await sync('logs', { puts: [log('log-a', 120), { ...log('log-d3', 900), name: 'Séance', debug: true }] });
        expect(await CloudItem.countDocuments({ clientId: 'log-d3' })).toBe(0);
        expect((await me()).xp).toBe(120);
      });

      it("un libellé voisin n'est pas ignoré", async () => {
        await sync('logs', { puts: [debugLog('log-e', '[DEBUG:AUTRE]', 200)] });
        expect(await CloudItem.countDocuments({ clientId: 'log-e' })).toBe(1);
        expect((await me()).xp).toBe(200);
      });

      it("une entrée déjà enregistrée ne compte pas dans l'XP et n'est pas renvoyée", async () => {
        await CloudItem.create([
          { user: (await me())._id, kind: 'logs', clientId: 'log-a', data: log('log-a', 120) },
          { user: (await me())._id, kind: 'logs', clientId: 'log-d4', data: debugLog('log-d4', '[DEBUG:REPS]', 700) },
        ]);
        await sync('logs', { puts: [log('log-b', 80)] });
        expect((await me()).xp).toBe(200);
        const back = await list('logs');
        expect(back.body.items.map((i) => i.id).sort()).toEqual(['log-a', 'log-b']);
      });

      it("le plancher d'XP reste appliqué", async () => {
        await User.updateOne({ email: 'cloud@test.fr' }, { $set: { xp: 5000 } });
        await sync('logs', { puts: [log('log-a', 100), debugLog('log-d5', '[DEBUG:XP]', 9000)] });
        expect((await me()).xp).toBe(5000);
      });

      it("une grosse entrée déjà enregistrée ne s'ajoute pas au plancher", async () => {
        const id = (await me())._id;
        await User.updateOne({ _id: id }, { $set: { xp: 6800, xpFloor: 6800 } });
        await CloudItem.create([
          { user: id, kind: 'logs', clientId: 'log-a', data: log('log-a', 2000) },
          { user: id, kind: 'logs', clientId: 'log-d6', data: debugLog('log-d6', '[DEBUG:XP]', 5000) },
        ]);
        const res = await request(app).post('/api/users/me/sync-xp').set('Authorization', `Bearer ${token}`).send({ xp: 11800 });
        expect(res.statusCode).toBe(200);
        expect(res.body.xp).toBe(6800);
      });

      it("les autres types de sauvegarde ne sont pas filtrés", async () => {
        const res = await sync('prefs', { puts: [{ id: 'profileTheme', name: '[DEBUG:XP]' }] });
        expect(res.body.saved).toBe(1);
        expect(res.body.ignored).toBe(0);
      });
    });

    it("ignore une XP négative et applique le plafond d'ancienneté", async () => {
      await sync('logs', { puts: [log('log-a', -5000), log('log-b', 999999)] });
      const { XP_CEILING_PER_DAY } = require('../services/user.service');
      expect((await me()).xp).toBe(XP_CEILING_PER_DAY);
    });

    describe("plancher : XP connue avant la sauvegarde", () => {
      // 3 séances de 1000 XP et une quête de 500 XP : 3500 XP réelles.
      const fullHistory = () => [log('log-s1', 1000), log('log-s2', 1000), log('log-s3', 1000), log('log-q1', 500)];
      const setXp = (xp) => User.updateOne({ email: 'cloud@test.fr' }, { $set: { xp } });

      it('historique complet : XP inchangée', async () => {
        await setXp(3500);
        await sync('logs', { puts: fullHistory() });
        expect((await me()).xp).toBe(3500);
      });

      it('historique partiel : XP maintenue au plancher', async () => {
        await setXp(3500);
        await sync('logs', { puts: [log('log-s1', 1000), log('log-q1', 500)] });
        expect((await me()).xp).toBe(3500);
      });

      it('dernière séance comptée deux fois : retirée du plancher', async () => {
        const user = await me();
        await setXp(3620);
        await finished(user._id, 60, { xpEarned: 120 });
        await sync('logs', { puts: fullHistory() });
        expect((await me()).xp).toBe(3500);
        expect((await me()).xpFloor).toBe(3500);
      });

      it('nouvel appareil : séances reconstruites puis entrée de complément', async () => {
        await setXp(3500);
        await sync('logs', { puts: [log('log-srv-1', 1000), log('log-srv-2', 1000), log('log-srv-3', 1000)] });
        expect((await me()).xp).toBe(3500);
        await sync('logs', { puts: [log('log-account-xp', 500)] });
        expect((await me()).xp).toBe(3500);
      });

      it('suppression d\'une séance récente : jamais sous le plancher', async () => {
        await setXp(1000);
        await sync('logs', { puts: [log('log-a', 700), log('log-b', 600)] });
        expect((await me()).xp).toBe(1300);
        await sync('logs', { dels: ['log-b'] });
        expect((await me()).xp).toBe(1000);
      });

      it('suppression d\'une séance ancienne : XP maintenue au plancher', async () => {
        await setXp(3500);
        await sync('logs', { puts: fullHistory() });
        await sync('logs', { dels: ['log-s1'] });
        expect((await me()).xp).toBe(3500);
      });

      // Décision 0004 : un gain marqué aboveFloor s'ajoute au plancher.
      describe('nouvelle séance quand la somme réelle est sous le plancher (#124, #221)', () => {
        const gain = (id, xp, extra) => ({ ...log(id, xp), aboveFloor: true, ...extra });
        const withComplement = async () => {
          await User.updateOne({ email: 'cloud@test.fr' }, { $set: { xp: 1000, xpFloor: 1000 } });
          await sync('logs', { puts: [log('log-a', 300), log('log-b', 200), log('log-account-xp', 500)] });
          expect((await me()).xp).toBe(1000);
        };

        it("le gain fait monter l'XP et le niveau, sans redescendre après les synchronisations suivantes", async () => {
          await withComplement();
          const levelBefore = (await me()).level;
          await sync('logs', { puts: [gain('log-new', 600)] });
          expect((await me()).xp).toBe(1600);
          expect((await me()).level).toBeGreaterThan(levelBefore);
          await sync('logs', { puts: [gain('log-new', 600)] });
          await sync('logs', { puts: [log('log-account-xp', 500)] });
          const res = await request(app).post('/api/users/me/sync-xp').set('Authorization', `Bearer ${token}`).send({ xp: 1600 });
          expect(res.body.xp).toBe(1600);
          expect((await me()).xp).toBe(1600);
        });

        it("ancienne version de l'application : la séance non marquée laisse l'XP stable", async () => {
          await withComplement();
          await sync('logs', { puts: [log('log-new', 6)] });
          expect((await me()).xp).toBe(1000);
          await sync('logs', { puts: [log('log-account-xp', 494)] });
          expect((await me()).xp).toBe(1000);
        });

        it("un historique incomplet garde le plancher et le gain", async () => {
          await User.updateOne({ email: 'cloud@test.fr' }, { $set: { xp: 1000, xpFloor: 1000 } });
          await sync('logs', { puts: [gain('log-new', 6)] });
          expect((await me()).xp).toBe(1006);
          await sync('logs', { puts: [log('log-a', 300)] });
          expect((await me()).xp).toBe(1006);
        });

        it("premier envoi d'un compte : une séance déjà dans son XP n'est pas comptée deux fois", async () => {
          await setXp(552);
          const date = new Date(Date.now() - 60000).toISOString();
          await sync('logs', { puts: [log('log-a', 500), gain('log-new', 52, { date })] });
          expect((await me()).xp).toBe(552);
          await sync('logs', { puts: [gain('log-next', 10, { date: new Date(Date.now() + 1000).toISOString() })] });
          expect((await me()).xp).toBe(562);
        });

        it("supprimer la séance ajoutée ramène l'XP au plancher", async () => {
          await withComplement();
          await sync('logs', { puts: [gain('log-new', 6)] });
          await sync('logs', { dels: ['log-new'] });
          expect((await me()).xp).toBe(1000);
        });

        it("la liste renvoie le plancher et sa date", async () => {
          await setXp(400);
          await sync('logs', { puts: [log('log-a', 300)] });
          const res = await list('logs');
          expect(res.body.xpFloor).toBe(400);
          expect(new Date(res.body.xpFloorAt).getTime()).toBeLessThanOrEqual(Date.now());
          expect((await list('prefs')).body.xpFloor).toBeUndefined();
        });

        it("sans complément, la séance ajoutée au-dessus du plancher reste comptée", async () => {
          await setXp(400);
          await sync('logs', { puts: [log('log-a', 300), log('log-b', 200)] });
          expect((await me()).xp).toBe(500);
          await sync('logs', { puts: [log('log-new', 6)] });
          expect((await me()).xp).toBe(506);
          await sync('logs', { puts: [log('log-b', 200)] });
          expect((await me()).xp).toBe(506);
        });
      });

      it("le plafond d'ancienneté s'applique après le maximum", async () => {
        await setXp(20000);
        await sync('logs', { puts: [log('log-a', 100)] });
        const { XP_CEILING_PER_DAY } = require('../services/user.service');
        expect((await me()).xp).toBe(XP_CEILING_PER_DAY);
      });
    });
  });

  describe('GET /api/cloud/recovery — reconstruire un historique perdu', () => {
    it("renvoie les séances terminées et l'XP acquise sans la dernière séance comptée deux fois", async () => {
      const user = await User.findOne({ email: 'cloud@test.fr' });
      await User.updateOne({ _id: user._id }, { $set: { xp: 10000 } });
      await finished(user._id, 60);
      await finished(user._id, 2000, { durationSeconds: 600 });            // plus ancienne : déjà absorbée
      await finished(user._id, 3000, { shortSession: true });               // séance courte : 0
      await finished(user._id, 4000, { serverXpAdded: false });            // déjà corrigée : 0
      await Workout.create({ user: user._id, name: 'Brouillon', status: 'in_progress' });

      const res = await list('recovery');
      expect(res.statusCode).toBe(200);
      expect(res.body.xpFloor).toBe(10000 - 200);
      expect(res.body.workouts).toHaveLength(4);
      expect(res.body.workouts[0].exercises[0].sets[0]).toEqual({ weight: 80, reps: 8, completed: true });
    });

    it("mémorise l'XP de référence avant que le recalcul ne la remplace", async () => {
      const user = await User.findOne({ email: 'cloud@test.fr' });
      await User.updateOne({ _id: user._id }, { $set: { xp: 8000 } });
      await sync('logs', { puts: [log('log-a', 100)] });
      const res = await list('recovery');
      expect(res.body.xpFloor).toBe(8000);
      expect((await User.findById(user._id)).xp).toBe(8000);
    });

    it("🔒 ne renvoie jamais les séances d'un autre compte", async () => {
      const other = await User.findOne({ email: 'cloud-autre@test.fr' });
      await finished(other._id, 30);
      const res = await list('recovery');
      expect(res.body.workouts).toEqual([]);
    });
  });
});
