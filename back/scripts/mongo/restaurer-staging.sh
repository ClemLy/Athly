#!/bin/zsh
# Restaure une archive de sauvegarde dans la base de répétition athly_staging (#64).
# Aucun identifiant ni nom d'hôte dans ce fichier : l'URI est demandée au clavier, sans écho.
# Toute cible autre que athly_staging est refusée, en particulier athly et test.
#   zsh back/scripts/mongo/restaurer-staging.sh ~/AthlySauvegardes/athly-AAAA-MM-JJ-HHMM.gz

set +x
set -eu
set -o pipefail
umask 077

SCRIPTS=${0:A:h}
CIBLE=athly_staging
SOURCE=athly
ARCHIVE=${1:-}
URI=''
HOTE_URI=''
UTILISATEUR_URI=''
SECRET_URI=''

mask() {
  local t=$1 v
  for v in "$UTILISATEUR_URI" "$SECRET_URI" "$HOTE_URI"; do
    [[ -n $v ]] && t=${t//$v/<masqué>}
  done
  print -r -- "$t" | sed -E \
    -e 's#mongodb(\+srv)?://[^[:space:]"]+#<uri masquée>#g' \
    -e 's#[A-Za-z0-9.-]+\.mongodb\.net(:[0-9]+)?#<hôte>#g' \
    -e 's#[0-9]{1,3}(\.[0-9]{1,3}){3}(:[0-9]+)?#<hôte>#g'
}

nettoyer() {
  local code=$?
  unset URI MONGO_URI_CONTROLE HOTE_URI UTILISATEUR_URI SECRET_URI 2>/dev/null || true
  return $code
}
trap nettoyer EXIT
trap 'exit 130' INT TERM

echec() {
  print -r -- "ÉCHEC : $1" >&2
  [[ -n ${2:-} ]] && mask "$2" >&2
  exit 1
}

for outil in mongosh mongorestore; do
  command -v $outil >/dev/null || echec "$outil est introuvable."
done
[[ -n $ARCHIVE && -f $ARCHIVE ]] || echec "indiquer le chemin de l'archive en argument."

if [[ -f $ARCHIVE.sha256 ]]; then
  (cd "${ARCHIVE:h}" && shasum -a 256 -c "${ARCHIVE:t}.sha256" >/dev/null 2>&1) || echec "l'empreinte de l'archive ne correspond pas."
fi

IFS= read -rs "URI?URI du cluster (utilisateur limité à ${CIBLE}) : "; print >&2
[[ -n $URI ]] || echec "URI vide."

authority=${${URI#*://}%%/*}
if [[ $authority == *@* ]]; then
  userinfo=${authority%@*}
  UTILISATEUR_URI=${userinfo%%:*}
  SECRET_URI=${userinfo#*:}
  HOTE_URI=${authority##*@}
else
  HOTE_URI=$authority
fi

# Nom de base de l'URI : absent ou exactement athly_staging (casse et espaces comptent), sinon refus.
DELAI_MS=15000
if [[ $URI =~ '^(mongodb(\+srv)?://[^/?]+)/?([^/?]*)(\?.*)?$' ]]; then
  nom_uri=${match[3]}
  [[ -z $nom_uri || $nom_uri == "$CIBLE" ]] || echec "l'URI désigne une base autre que ${CIBLE}."
  parametres=${match[4]:-}
  if [[ -z $parametres ]]; then parametres="?"; else parametres="${parametres}&"; fi
  URI="${match[1]}/${CIBLE}${parametres}serverSelectionTimeoutMS=${DELAI_MS}&connectTimeoutMS=${DELAI_MS}"
else
  echec "URI illisible."
fi
[[ $CIBLE == athly_staging ]] || echec "cible inattendue."

# Contrôle de connexion avant la restauration : arrêt au bout de 15 s si le cluster ne répond pas.
ping=$(MONGO_URI_CONTROLE=$URI mongosh --nodb --quiet --eval 'const b = connect(process.env.MONGO_URI_CONTROLE); if (b.getName() !== "athly_staging") throw new Error("base inattendue"); b.runCommand({ ping: 1 }); print("connexion ok")' 2>&1) \
  || echec "le cluster ne répond pas dans les ${DELAI_MS} ms." "$ping"

sortie=$(mongorestore --config=<(printf 'uri: "%s"\n' "$URI") --gzip --archive="$ARCHIVE" \
  --nsInclude="${SOURCE}.*" --nsFrom="${SOURCE}.*" --nsTo="${CIBLE}.*" --drop 2>&1) \
  || echec "mongorestore a échoué." "$sortie"
print -r -- "$(mask "$(print -r -- "$sortie" | tail -1)")"

neutre=$(MONGO_URI_CONTROLE=$URI mongosh --nodb --quiet --file "$SCRIPTS/neutraliser-staging.js" 2>&1) \
  || echec "la neutralisation a échoué." "$neutre"
print -r -- "$neutre"

comptes=$(MONGO_URI_CONTROLE=$URI mongosh --nodb --quiet --file "$SCRIPTS/comptes.js" 2>&1) \
  || echec "le comptage a échoué." "$comptes"
print -r -- "$comptes"
