// Nettoyage des rapports d'erreur avant envoi (même règles que back/utils/errorScrub.js). Le rapport est reconstruit à partir
// d'une liste de champs autorisés : tout ce qui n'y figure pas est abandonné.
// Gardé : type d'erreur, message nettoyé, pile, route, méthode, code de statut,
// version et environnement.

const SENSITIVE_KEYS = 'email|e-mail|mail|pseudo|username|name|password|mot_de_passe|token|authorization|cookie|referralCode|discriminator';

const REPLACEMENTS = [
  // Adresses complètes, dont les chaînes de connexion et leurs identifiants.
  [/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]+/gi, '[url]'],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]'],
  [/\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*/g, '[jeton]'],
  [/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, '$1 [jeton]'],
  // Valeur d'un champ sensible : { pseudo: "Bob" }, email=a, "token":"x".
  [new RegExp(`\\b(${SENSITIVE_KEYS})\\b(["']?\\s*[:=]\\s*)(?:"[^"]*"|'[^']*'|[^\\s,;}]+)`, 'gi'), '$1$2[masqué]'],
  // Valeur rejetée par Mongoose : Cast to ObjectId failed for value "..." (type string)
  [/(for value )[\s\S]+?( \(type)/g, '$1[masqué]$2'],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]'],
  [/\b[0-9a-f]{24}\b/gi, '[id]'],
  [/\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b/gi, '[ip]'],
  [/\b(?:[0-9a-f]{1,4}:){1,7}(?::[0-9a-f]{1,4}){1,7}\b|(?<![\w:])::[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6}\b/gi, '[ip]'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[ip]'],
];

function scrubText(text) {
  if (typeof text !== 'string') return text;
  return REPLACEMENTS.reduce((acc, [pattern, by]) => acc.replace(pattern, by), text);
}

const looksLikeId = (segment) => /^[0-9a-f]{24}$/i.test(segment)
  || /^\d+$/.test(segment)
  || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)
  || segment.includes('@')
  || segment.includes('%')
  || segment.length > 40;

// Chemin sans origine, sans paramètres de requête ni fragment, avec les segments
// qui ressemblent à un identifiant remplacés par :id.
function cleanPath(url) {
  if (typeof url !== 'string') return undefined;
  const path = url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '').split(/[?#]/)[0] || '/';
  return path.split('/').map((s) => (s && looksLikeId(s) ? ':id' : s)).join('/');
}

// Dossier du projet seulement : pas de chemin absolu de la machine qui exécute le code.
function cleanFilename(filename) {
  if (typeof filename !== 'string') return undefined;
  const clean = cleanPath(filename);
  const modules = clean.lastIndexOf('/node_modules/');
  if (modules >= 0) return clean.slice(modules + 1);
  const root = clean.search(/\/(back|front)\//);
  if (root >= 0) return clean.slice(root + 1);
  return clean.split('/').slice(-2).join('/');
}

const pick = (source, keys) => keys.reduce((acc, k) => {
  if (source && source[k] !== undefined) acc[k] = source[k];
  return acc;
}, {});

function cleanFrame(frame) {
  const out = pick(frame, ['function', 'lineno', 'colno', 'in_app']);
  if (frame.filename) out.filename = cleanFilename(frame.filename);
  return out;
}

function cleanException(value) {
  const out = { type: value.type, value: scrubText(value.value) };
  const frames = value.stacktrace && value.stacktrace.frames;
  if (Array.isArray(frames)) out.stacktrace = { frames: frames.map(cleanFrame) };
  return out;
}

const TAGS = ['route', 'method', 'status_code'];

function scrubEvent(event) {
  const out = pick(event, ['event_id', 'timestamp', 'platform', 'level', 'release', 'environment', 'sdk']);
  if (typeof event.message === 'string') out.message = scrubText(event.message);
  const values = event.exception && event.exception.values;
  if (Array.isArray(values)) out.exception = { values: values.map(cleanException) };

  const tags = pick(event.tags, TAGS);
  if (typeof tags.route === 'string') tags.route = cleanPath(tags.route);
  if (Object.keys(tags).length) out.tags = tags;

  if (event.request) {
    const request = {};
    if (event.request.method) request.method = event.request.method;
    const url = cleanPath(event.request.url);
    if (url) request.url = url;
    if (Object.keys(request).length) out.request = request;
  }
  return out;
}

export { scrubEvent, scrubText, cleanPath, cleanFilename };
