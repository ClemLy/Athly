'use strict';

const { test, expect } = require('@playwright/test');
const { API, APP, COMPTES, MOT_DE_PASSE } = require('../adresses');

let horsMachine;
let erreurs;

test.beforeEach(async ({ page, request }) => {
  horsMachine = [];
  erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  // Rien ne sort de la machine. Les photos d'exercices, sur un CDN, sont
  // bloquées sans compter comme une erreur.
  await page.route((url) => /^https?:$/.test(url.protocol) && ![API, APP].includes(url.origin), (route) => {
    if (route.request().resourceType() !== 'image') horsMachine.push(route.request().url());
    return route.abort();
  });
  const heure = await (await request.post(`${API}/__horloge/0`)).text();
  await page.clock.install({ time: new Date(heure) });
});

test.afterEach(() => {
  expect(erreurs).toEqual([]);
  expect(horsMachine).toEqual([]);
});

/** Se connecte par l'écran et rend de quoi interroger l'API avec le même compte. */
async function seConnecter(page, request, email) {
  await page.goto('/connexion');
  await page.getByRole('textbox').nth(0).fill(email);
  await page.locator('input[type="password"]').fill(MOT_DE_PASSE);
  const reponse = page.waitForResponse((r) => r.url().endsWith('/auth/login'));
  await page.getByRole('button', { name: 'Se connecter' }).click();
  const { token } = await (await reponse).json();
  await expect(page.getByRole('heading', { name: 'Bonjour, Fumee' })).toBeVisible();

  const headers = { Authorization: `Bearer ${token}` };
  const lire = async (chemin) => {
    const res = await request.get(`${API}/api${chemin}`, { headers });
    expect(res.status()).toBe(200);
    return res.json();
  };
  return {
    envoyer: (chemin, data) => request.post(`${API}/api${chemin}`, { headers, data }),
    compte: async () => { const corps = await lire('/users/me'); return corps.user ?? corps; },
    seances: async () => (await lire('/cloud/logs')).items.filter((i) => !i.deleted && !i.data.type),
  };
}

/** Fait une séance de 20 minutes et rend les valeurs d'XP affichées par l'écran de fin. */
async function faireUneSeance(page, request, { salon } = {}) {
  await page.goto('/seances');
  await page.getByText('Push', { exact: false }).first().click();
  await page.getByText('Lancer la séance', { exact: true }).click();
  await page.getByText('Développé couché', { exact: true }).last().click();
  const champs = page.locator('input:visible');
  await champs.nth(0).fill('60');
  await champs.nth(1).fill('10');
  await page.getByRole('checkbox').first().click();

  await request.post(`${API}/__horloge/${20 * 60}`);
  await page.clock.fastForward('20:00');
  if (salon) {
    // Rattache la séance au salon, comme le fait le départ d'une séance Multi.
    await page.evaluate((lobbyId) => {
      const cle = 'athly:workout:inprogress:v1';
      localStorage.setItem(cle, JSON.stringify({ ...JSON.parse(localStorage.getItem(cle)), lobbyId }));
    }, salon);
    await page.goto('/seances');
    await page.getByText('Reprendre', { exact: true }).last().click();
  } else {
    await page.goBack();
  }

  // Relève chaque valeur affichée, même une fraction de seconde (#116).
  await page.evaluate(() => {
    window.valeursXp = [];
    new MutationObserver(() => {
      if (!document.body.textContent.includes('Séance terminée')) return;
      const gros = [...document.querySelectorAll('[dir="auto"]')]
        .find((e) => /^\+[\d\s]+ XP$/.test(e.textContent) && parseFloat(getComputedStyle(e).fontSize) > 30);
      if (gros && window.valeursXp.at(-1) !== gros.textContent) window.valeursXp.push(gros.textContent);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await page.getByText(/^Terminer/).last().click();
  await expect(page.getByText('Séance terminée')).toBeVisible();
  await page.waitForTimeout(2500);
  return page.evaluate(() => window.valeursXp.map((v) => Number(v.replace(/\D/g, ''))));
}

test('connexion, séance, XP et coffre', async ({ page, request }) => {
  const { compte, seances } = await seConnecter(page, request, COMPTES.parcours);
  const avant = await compte();

  const valeurs = await faireUneSeance(page, request);
  expect(valeurs, "l'écran de fin affiche une seule valeur, sans passer par +0").toHaveLength(1);
  expect(valeurs[0]).toBeGreaterThan(0);

  await test.step("séance enregistrée, XP du compte égale à l'écran de fin", async () => {
    await expect.poll(async () => (await seances()).length).toBe(1);
    await expect.poll(async () => (await compte()).xp).toBe(avant.xp + valeurs[0]);
    // Un gain de niveau ouvre une célébration par-dessus l'écran de fin.
    const continuer = page.getByText('Continuer', { exact: true });
    if (await continuer.count()) await continuer.last().click();
    await page.getByRole('button', { name: 'Voir mes statistiques' }).click();
    await page.getByText('Historique', { exact: true }).last().click();
    await expect(page.getByRole('button', { name: /Push/ }).first()).toBeVisible();
  });

  await test.step('le coffre gagné donne un objet', async () => {
    await page.goto('/profil/inventaire');
    await page.getByText('Ouvrir un coffre', { exact: true }).click();
    await expect.poll(async () => (await compte()).totalChestsOpened).toBe(1);
    const { inventory } = await compte();
    expect(inventory).toHaveLength(1);
    expect(inventory[0].itemType).not.toBe('CHEST_KEY');
  });
});

test("troisième séance du jour : enregistrée, l'écran de fin affiche +0 XP", async ({ page, request }) => {
  const { envoyer, compte, seances } = await seConnecter(page, request, COMPTES.limite);
  const date = await page.evaluate(() => new Date().toISOString());
  const deja = ['a', 'b'].map((id) => ({
    id, date, name: 'Séance du matin', xpEarned: 10, aboveFloor: true, exercises: [],
    totalVolume: 0, setsCompleted: 1, durationSeconds: 1200, muscleDistribution: {},
  }));
  expect((await envoyer('/cloud/logs/sync', { puts: deja, dels: [] })).status()).toBe(200);
  // Quêtes du jour déjà faites : seule la séance compte.
  await page.evaluate(() => {
    const cle = '@athly_daily_quests';
    const etat = JSON.parse(localStorage.getItem(cle));
    localStorage.setItem(cle, JSON.stringify({
      ...etat, bonusClaimed: true, quests: etat.quests.map((q) => ({ ...q, completed: true })),
    }));
  });
  const avant = await compte();

  expect(await faireUneSeance(page, request)).toEqual([0]);
  await expect.poll(async () => (await seances()).length).toBe(3);
  expect((await compte()).xp).toBe(avant.xp);
});

test("séance Multi : le bonus d'équipe est gardé quand la réponse de fin se perd", async ({ page, request }) => {
  const { envoyer, compte, seances } = await seConnecter(page, request, COMPTES.multi);
  const { token } = await (await request.post(`${API}/api/auth/login`, { data: { email: COMPTES.ami, password: MOT_DE_PASSE } })).json();
  const ami = (chemin) => request.post(`${API}/api${chemin}`, { headers: { Authorization: `Bearer ${token}` } });

  const salon = (await (await envoyer('/lobby/create')).json()).lobby._id;
  await ami(`/lobby/${salon}/ready`);
  await envoyer(`/lobby/${salon}/ready`);
  expect((await ami(`/lobby/${salon}/finish`)).status()).toBe(200);

  // L'API reçoit la fin de séance, le téléphone ne reçoit pas la réponse.
  await page.route(`**/lobby/${salon}/finish`, async (route) => { await route.fetch(); await route.abort(); });
  const avant = await compte();
  const [gain] = await faireUneSeance(page, request, { salon });

  await expect.poll(async () => (await seances()).length).toBe(1);
  await expect.poll(async () => (await compte()).xp).toBe(avant.xp + gain + Math.round(gain * 0.15));
});

/** Le bouton est entier dans l'écran, hors du bandeau, et reçoit l'appui. */
async function toucherHorsLigne(page, bouton) {
  const zone = await bouton.boundingBox();
  const bandeau = await page.getByText(/^Hors ligne/).boundingBox();
  const nom = await bouton.textContent();
  expect(zone.y + zone.height, `« ${nom} » dépasse de l'écran`).toBeLessThanOrEqual(640);
  const separes = zone.y >= bandeau.y + bandeau.height || zone.y + zone.height <= bandeau.y;
  expect(separes, `« ${nom} » est sous le bandeau hors ligne`).toBe(true);
  await bouton.click();
}

test('séance hors ligne : aucun bouton sous le bandeau, envoi au retour du réseau', async ({ page, request, context }) => {
  const { compte, seances } = await seConnecter(page, request, COMPTES.horsLigne);
  const avant = await compte();
  await context.setOffline(true);
  await expect(page.getByText(/^Hors ligne/)).toBeVisible();
  const bouton = (name) => page.getByRole('button', { name }).last();

  await toucherHorsLigne(page, page.getByText('Séances', { exact: true }).last());
  await page.getByText('Push', { exact: false }).first().click();
  // Une fenêtre passe au-dessus du bandeau : un appui réel suffit.
  await page.getByText('Lancer la séance', { exact: true }).click();

  await test.step('échauffement', async () => {
    await toucherHorsLigne(page, bouton('Commencer'));
    await page.getByRole('button', { name: /^Quitter/ }).click();
  });

  await test.step('série, repos et exercice suivant', async () => {
    await page.getByText('Développé couché', { exact: true }).last().click();
    const champs = page.locator('input:visible');
    await champs.nth(0).fill('60');
    await champs.nth(1).fill('10');
    await page.getByRole('checkbox').first().click();
    await toucherHorsLigne(page, bouton('Passer le repos'));
    await toucherHorsLigne(page, bouton(/^Exercice suivant/));
    await expect(page.getByText('Exercice 2 sur', { exact: false })).toBeVisible();
    await toucherHorsLigne(page, bouton('Retour à la séance'));
  });

  await request.post(`${API}/__horloge/${20 * 60}`);
  await page.clock.fastForward('20:00');
  await toucherHorsLigne(page, bouton('Terminer la séance'));
  await expect(page.getByText('Séance terminée')).toBeVisible();
  expect(await seances()).toHaveLength(0);
  const continuer = page.getByText('Continuer', { exact: true });
  await page.waitForTimeout(2500);
  if (await continuer.count()) await continuer.last().click();
  await page.getByRole('button', { name: 'Voir mes statistiques' }).click();
  await toucherHorsLigne(page, page.getByText('Historique', { exact: true }).last());

  await context.setOffline(false);
  await expect(page.getByText(/^Hors ligne/)).toHaveCount(0);
  await expect.poll(async () => (await seances()).length).toBe(1);
  await expect.poll(async () => (await compte()).xp).toBeGreaterThan(avant.xp);
});
