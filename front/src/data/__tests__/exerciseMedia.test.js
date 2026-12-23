// Tests de non-régression des démonstrations d'exercices (exerciseMedia.js).
// Une correspondance qui ne pointe plus vers un exercice existant (exercice
// renommé dans le catalogue, faute de frappe…) ferait disparaître sa démo sans
// la moindre erreur : ces tests la font échouer bruyamment.

const fs = require('fs');
const path = require('path');
const {
  getExerciseDemo, DRAWINGS_PATH, DRAWINGS_CREDIT, __DEMOS, __ALIASES,
} = require('../exerciseMedia');
const { BUILTIN_CATALOG } = require('../exerciseCatalog');
const { TEMPLATES, CALI_TEMPLATES } = require('../workoutTemplates');
const { CALI_EXERCISES } = require('../calisthenics');

const FRONT = path.join(__dirname, '..', '..', '..');
const catalogKeys = new Set(BUILTIN_CATALOG.map((e) => e.id.replace(/^bx-/, '')));

describe('exerciseMedia', () => {
  test('chaque clé correspond à un exercice du catalogue', () => {
    const unknown = Object.keys(__DEMOS).filter((k) => !catalogKeys.has(k));
    expect(unknown).toEqual([]);
  });

  test('chaque alias pointe vers une démo existante', () => {
    const broken = Object.entries(__ALIASES).filter(([, target]) => !__DEMOS[target]);
    expect(broken).toEqual([]);
  });

  test('une démo renvoie deux dessins servis par le site', () => {
    const demo = getExerciseDemo({ name: 'Développé couché' });
    expect(demo.frames).toEqual(['/exercices/0082-1.webp', '/exercices/0082-2.webp']);
  });

  // Écartés après comparaison à l'œil : banc qui paraît incliné, exercice debout
  // dessiné assis, variante, posture ambiguë ou mouvement incomplet.
  test.each([
    'Développé couché machine', 'Développé couché Smith', 'Développé décliné', 'Écarté haltères',
    'Développé militaire', 'Développé militaire haltères', 'Soulevé de terre', 'Tractions australiennes',
    'Inverted row barres', 'JM press', 'Dips bench', 'Squat zercher', 'Hack squat', 'Step-up', 'Crunch',
  ])('%s garde son mannequin ou son lien vidéo', (name) => {
    const exercise = BUILTIN_CATALOG.find((e) => e.name === name);
    const demo = getExerciseDemo(exercise);
    expect(demo?.frames).toBeUndefined();
    expect(demo?.figure || exercise.videoUrl).toBeTruthy();
  });

  // Mannequins retirés après comparaison à l'œil avec la consigne : matériel absent,
  // position fausse, membre qui traverse le corps, variante non montrée.
  test.each([
    'Tractions lestées', 'Pompes diamant', 'Squat bulgare', 'Toes to bar', 'Roue abdominale',
    'Pallof press', 'Plank up-down', 'Pompes archer', 'Cossack squat', 'Single leg calf raise',
    'Single leg hip thrust', 'Pompes clap', 'Pompes archer une main', 'Side plank lifts', 'Pompes au mur',
    'Développé haltères légères debout', 'Pike push-up mains sur la table', 'Pompes en équilibre profondes',
    'Dips lestés', 'Dips aux anneaux', 'Rowing sous la table genoux pliés',
    'Rowing sous la table jambes tendues', 'Rowing archer', 'Rowing à un bras', 'Face pull à l’élastique',
    'Tirage vertical à l’élastique', 'Suspension active', 'Tractions de scapula', 'Tractions négatives',
    'Tractions assistées à l’élastique', 'Tractions explosives', 'Tractions archer',
    'Tractions à un bras assistées', 'Tractions à un bras', 'Dips sur barre droite',
    'Transition de muscle-up', 'Muscle-up aux anneaux', 'Squat bulgare haltères', 'Shrimp squat',
    'Pistol squat lesté', 'Hip thrust poids du corps', 'Planche touche d’épaule',
    'Planche latérale sur les genoux', 'Marche du valet', 'Appui pieds surélevés', 'Poirier face au mur',
    'Posture du corbeau', 'Skin the cat', 'Drapeau humain groupé', 'Drapeau humain',
  ])('%s : pas de mannequin, un lien vidéo', (name) => {
    const exercise = BUILTIN_CATALOG.find((e) => e.name === name);
    expect(getExerciseDemo(exercise)).toBeNull();
    expect(exercise.videoUrl).toMatch(/^https:\/\/www\.youtube\.com\//);
  });

  test('un exercice de calisthénie a un dessin ou un mannequin, pas les deux', () => {
    const both = CALI_EXERCISES.filter((c) => c.demo && getExerciseDemo({ name: c.name }).frames);
    expect(both.map((c) => c.name)).toEqual([]);
  });

  test('le développé couché se fait à la barre, dans le catalogue comme dans les séances types', () => {
    const all = [...BUILTIN_CATALOG, ...TEMPLATES.flatMap((t) => (t.buildExercises ? t.buildExercises() : t.exercises))];
    const bench = all.filter((e) => e.name === 'Développé couché');
    expect(bench.length).toBeGreaterThan(1);
    bench.forEach((e) => expect(e.equipment).toEqual(['Barre']));
  });

  // La politique de sécurité du site bloque sans bruit une image d'un autre
  // domaine, et un fichier absent ne se voit qu'à l'écran.
  test('chaque image est autorisée par img-src et présente dans le site', () => {
    const { headers } = JSON.parse(fs.readFileSync(path.join(FRONT, 'vercel.json'), 'utf8'));
    const csp = headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
    const imgSrc = csp.split(';').map((d) => d.trim().split(/\s+/)).find(([name]) => name === 'img-src').slice(1);
    const site = 'https://site.test';
    const allowed = (url) => {
      const { origin } = new URL(url, site);
      return origin === site ? imgSrc.includes("'self'") : imgSrc.includes(origin);
    };
    expect(allowed('https://cdn.jsdelivr.net/photo.jpg')).toBe(false);

    const urls = Object.keys(__DEMOS).flatMap((key) => {
      const { name } = BUILTIN_CATALOG.find((e) => e.id === `bx-${key}`);
      return getExerciseDemo({ name }).frames;
    });
    expect(urls.filter((url) => !allowed(url))).toEqual([]);
    expect(urls.filter((url) => !fs.existsSync(path.join(FRONT, 'public', url)))).toEqual([]);
  });

  test('chaque dessin livré sert à un exercice, avec sa licence à côté', () => {
    const dir = path.join(FRONT, 'public', DRAWINGS_PATH);
    const used = new Set(Object.values(__DEMOS).flatMap((id) => [`${id}-1.webp`, `${id}-2.webp`]));
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.webp') && !used.has(f))).toEqual([]);
    expect(fs.readFileSync(path.join(dir, 'LICENSE.md'), 'utf8')).toMatch(/Everkinetic[\s\S]*CC BY-SA 4\.0[\s\S]*Modifications/);
    expect(DRAWINGS_CREDIT.text).toMatch(/Everkinetic, CC BY-SA 4\.0, modifiés/);
  });

  test('les dessins ne sont pas dans le précache', () => {
    const sw = fs.readFileSync(path.join(FRONT, 'public', 'sw.js'), 'utf8');
    expect(sw.match(/SHELL_ASSETS = \[([\s\S]*?)\]/)[1]).not.toContain(DRAWINGS_PATH);
  });

  test('chaque exercice du catalogue et des séances types a une démo ou un lien vidéo', () => {
    const all = [...BUILTIN_CATALOG];
    [...TEMPLATES, ...CALI_TEMPLATES].forEach((t) => {
      all.push(...(t.exercises || (typeof t.buildExercises === 'function' ? t.buildExercises() : [])));
    });
    expect(all.filter((e) => !getExerciseDemo(e) && !e.videoUrl).map((e) => e.name)).toEqual([]);
  });

  test('un exercice inconnu ou personnalisé n\'a pas de démo', () => {
    expect(getExerciseDemo({ name: 'Mon exercice maison' })).toBeNull();
    expect(getExerciseDemo(null)).toBeNull();
  });
});
