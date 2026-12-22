'use strict';

// Marque le build web après `expo export` : un identifiant tiré du contenu,
// écrit dans index.html (meta), dans sw.js (pour que le navigateur voie un
// nouveau service worker à chaque déploiement) et dans version.json.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PLACEHOLDER = '__BUILD_ID__';
const HASHED_FILES = ['index.html', 'register-sw.js', 'manifest.webmanifest', 'sw.js'];

function computeBuildId(contents) {
  const hash = crypto.createHash('sha256');
  for (const [name, content] of contents) {
    hash.update(`${name}\n`);
    hash.update(content);
    hash.update('\n');
  }
  return hash.digest('hex').slice(0, 10);
}

function stampHtml(html, buildId) {
  const meta = `<meta name="athly-build" content="${buildId}" />`;
  if (/<meta name="athly-build"/.test(html)) {
    return html.replace(/<meta name="athly-build"[^>]*>/, meta);
  }
  if (!html.includes('</head>')) throw new Error('index.html sans balise </head>');
  return html.replace('</head>', `${meta}</head>`);
}

function stampServiceWorker(source, buildId) {
  if (!source.includes(PLACEHOLDER)) throw new Error(`sw.js sans ${PLACEHOLDER}`);
  return source.split(PLACEHOLDER).join(buildId);
}

function stampDist(distDir, version) {
  const read = (f) => fs.readFileSync(path.join(distDir, f), 'utf8');
  const contents = HASHED_FILES.map((f) => [f, read(f)]);
  const buildId = computeBuildId(contents);

  fs.writeFileSync(path.join(distDir, 'index.html'), stampHtml(read('index.html'), buildId));
  fs.writeFileSync(path.join(distDir, 'sw.js'), stampServiceWorker(read('sw.js'), buildId));
  fs.writeFileSync(
    path.join(distDir, 'version.json'),
    `${JSON.stringify({ version, build: buildId })}\n`,
  );
  return buildId;
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const { expo } = require(path.join(root, 'app.json'));
  const id = stampDist(path.join(root, 'dist'), expo.version);
  console.log(`Build marqué : ${id}`);
}

module.exports = { computeBuildId, stampHtml, stampServiceWorker, stampDist, PLACEHOLDER };
