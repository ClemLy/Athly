// Affiche le nom de la base contenue dans une archive mongodump --archive --gzip.
// Lit seulement les en-têtes du fichier, sans connexion à une base.
//   node back/scripts/mongo/base-archive.js chemin/archive.gz
const fs = require('fs');
const zlib = require('zlib');

const MAGIQUE = 0x8199e26d;
const FIN = 0xffffffff;

// Champs texte d'un document BSON ; les autres types courants sont sautés.
function champsTexte(doc) {
  const champs = {};
  let p = 4;
  while (p < doc.length - 1) {
    const type = doc[p];
    const finNom = doc.indexOf(0, p + 1);
    const nom = doc.toString('utf8', p + 1, finNom);
    p = finNom + 1;
    if (type === 0x02) {
      const n = doc.readInt32LE(p);
      champs[nom] = doc.toString('utf8', p + 4, p + 3 + n);
      p += 4 + n;
    } else if (type === 0x10) p += 4;
    else if (type === 0x01 || type === 0x09 || type === 0x11 || type === 0x12) p += 8;
    else if (type === 0x08) p += 1;
    else if (type === 0x03 || type === 0x04) p += doc.readInt32LE(p);
    else if (type !== 0x0a) throw new Error('type BSON inattendu');
  }
  return champs;
}

function basesDeLArchive(contenu) {
  if (contenu.length < 8 || contenu.readUInt32LE(0) !== MAGIQUE) throw new Error('format non reconnu');
  const bases = new Set();
  let p = 4;
  let entete = true;
  for (;;) {
    const taille = contenu.readUInt32LE(p);
    if (taille === FIN) break;
    if (taille < 5 || p + taille > contenu.length) throw new Error('en-tête tronqué');
    if (!entete) {
      const { db } = champsTexte(contenu.subarray(p, p + taille));
      if (db && db !== 'admin') bases.add(db);
    }
    entete = false;
    p += taille;
  }
  return [...bases];
}

try {
  const bases = basesDeLArchive(zlib.gunzipSync(fs.readFileSync(process.argv[2])));
  if (bases.length !== 1) throw new Error(`${bases.length} bases dans l'archive, une seule attendue`);
  process.stdout.write(bases[0]);
} catch (erreur) {
  process.stderr.write(`Archive illisible : ${erreur.message}\n`);
  process.exit(1);
}
