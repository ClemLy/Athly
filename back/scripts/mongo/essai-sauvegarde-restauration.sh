#!/bin/bash
# Essai à blanc de sauvegarde-production.sh et restaurer-bascule.sh : aucune base n'est contactée.
# mongosh, mongodump et mongorestore sont remplacés par des doublures qui notent leurs appels.
#   bash back/scripts/mongo/essai-sauvegarde-restauration.sh
set -u
SCRIPTS=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf -- "${T:?}"' EXIT
mkdir "$T/bin" "$T/dest"
export JOURNAL=$T/appels SAUVEGARDE_DIR=$T/dest PATH=$T/bin:$PATH
reussis=0
echecs=0

cat > "$T/bin/mongosh" <<'FAUX'
#!/bin/bash
echo "mongosh" >> "$JOURNAL"
base=${MONGO_URI_CONTROLE#*://*/}; base=${base%%\?*}
case "$*" in
  *--eval*) echo "${FAUX_DOCUMENTS:-0}" ;;
  *comptes.js*) printf 'base : %s\nusers : 1 documents, 1 index (_id_)\n' "$base" ;;
  *) echo "plancher : essai" ;;
esac
FAUX
cat > "$T/bin/mongodump" <<'FAUX'
#!/bin/bash
echo "mongodump $*" >> "$JOURNAL"
for a in "$@"; do case $a in --archive=*) echo essai > "${a#--archive=}" ;; esac; done
FAUX
cat > "$T/bin/mongorestore" <<'FAUX'
#!/bin/bash
echo "mongorestore $*" >> "$JOURNAL"
echo "1 document(s) restored successfully. 0 document(s) failed to restore."
FAUX
chmod +x "$T/bin/"*

# Archive fictive : mot magique, en-tête, un bloc de métadonnées par base, terminateur.
archive() {
  local nom=$1; shift
  node -e '
    const fs = require("fs"), zlib = require("zlib"), crypto = require("crypto");
    const [fichier, ...bases] = process.argv.slice(1);
    const int = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
    const doc = (champs) => {
      const corps = Buffer.concat(Object.entries(champs).map(([k, v]) => Buffer.concat(
        [Buffer.from([2]), Buffer.from(k + "\0"), int(Buffer.byteLength(v) + 1), Buffer.from(v + "\0")])));
      return Buffer.concat([int(corps.length + 5), corps, Buffer.from([0])]);
    };
    const contenu = Buffer.concat([int(0x8199e26d), doc({ version: "0.1" }),
      ...bases.map((db) => doc({ db, collection: "users" })), int(0xffffffff)]);
    fs.writeFileSync(fichier, zlib.gzipSync(contenu));
    const empreinte = crypto.createHash("sha256").update(fs.readFileSync(fichier)).digest("hex");
    fs.writeFileSync(fichier + ".sha256", `${empreinte}  ${require("path").basename(fichier)}\n`);
  ' "$T/$nom" "$@"
}

# verifier "libellé" code_attendu(0 ou 1) texte_attendu
verifier() {
  if [[ $(( code != 0 )) == "$2" ]] && grep -qF -- "$3" "$T/sortie" "$JOURNAL"; then
    reussis=$((reussis + 1))
  else
    echecs=$((echecs + 1)); echo "ÉCHEC : $1"; cat "$T/sortie"
  fi
}
# sans_appel "libellé" commande
sans_appel() {
  if grep -q "^$2" "$JOURNAL"; then echecs=$((echecs + 1)); echo "ÉCHEC : $1"; else reussis=$((reussis + 1)); fi
}

sauvegarder() { # base_cible uri
  : > "$JOURNAL"
  printf '%s\n\n' "$2" | BASE_CIBLE=$1 zsh "$SCRIPTS/sauvegarde-production.sh" > "$T/sortie" 2>&1
  code=$?
}
restaurer() { # base_cible archive uri
  : > "$JOURNAL"
  printf '%s\n' "$3" | BASE_CIBLE=$1 zsh "$SCRIPTS/restaurer-bascule.sh" "$T/$2" > "$T/sortie" 2>&1
  code=$?
}

URI=mongodb://faux:faux@hote.invalid

for refusee in athly test admin local config sample_mflix 'Base Invalide'; do
  sauvegarder "$refusee" "$URI/"
  verifier "sauvegarde refuse $refusee" 1 BASE_CIBLE
  sans_appel "sauvegarde de $refusee sans appel" mongo
done
sauvegarder base_essai "$URI/autre_base"
verifier "sauvegarde refuse une URI d'une autre base" 1 "autre que base_essai"
sans_appel "URI d'une autre base sans appel" mongo
sauvegarder base_essai "$URI/?retryWrites=true"
verifier "sauvegarde de la base nommée" 0 "--db=base_essai"
verifier "archive au nom de la base" 0 "archive : base_essai-"

archive source.gz base_source
for refusee in athly test admin local config sample_mflix ''; do
  restaurer "$refusee" source.gz "$URI/"
  verifier "restauration refuse '$refusee'" 1 BASE_CIBLE
  sans_appel "restauration vers '$refusee' sans appel" mongo
done
restaurer base_essai source.gz "$URI/"
verifier "base détectée dans l'archive" 0 "base source : base_source, base cible : base_essai"
verifier "renommage depuis la base détectée" 0 "--nsFrom=base_source.* --nsTo=base_essai.*"
FAUX_DOCUMENTS=5 restaurer base_essai source.gz "$URI/"
verifier "cible non vide refusée" 1 "contient déjà 5 documents"
sans_appel "cible non vide sans restauration" mongorestore
archive deux.gz base_a base_b
restaurer base_essai deux.gz "$URI/"
verifier "archive à deux bases refusée" 1 "non détectée"
sans_appel "archive à deux bases sans appel" mongo
echo essai | gzip > "$T/invalide.gz"; (cd "$T" && shasum -a 256 invalide.gz > invalide.gz.sha256)
restaurer base_essai invalide.gz "$URI/"
verifier "archive non reconnue refusée" 1 "format non reconnu"

echo "vérifications réussies : $reussis, en échec : $echecs"
[[ $echecs -eq 0 ]]
