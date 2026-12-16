#!/bin/zsh
# Restaure une archive de sauvegarde dans une base nommée (bascule ou reprise après incident).
# La base source est lue dans l'archive et ses collections sont renommées vers BASE_CIBLE.
# Contrairement à restaurer-staging.sh : aucune donnée n'est neutralisée et aucun mot de passe
# de test n'est posé. La cible est toujours nommée avec BASE_CIBLE ; athly, test et les bases
# système sont refusées. Une cible qui contient déjà des documents est refusée, sauf REMPLACER=oui.
# L'URI est demandée au clavier, sans écho. Depuis la racine du dépôt :
#   BASE_CIBLE=<base> zsh back/scripts/mongo/restaurer-bascule.sh ~/AthlySauvegardes/<base source>-AAAA-MM-JJ-HHMM.gz

set +x
set -eu
set -o pipefail
umask 077

SCRIPTS=${0:A:h}
CIBLE=${BASE_CIBLE:-}
SOURCE=''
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

for outil in mongosh mongorestore node; do
  command -v $outil >/dev/null || echec "$outil est introuvable."
done

[[ -n $CIBLE ]] || echec "définir BASE_CIBLE."
[[ $CIBLE =~ '^[a-z][a-z0-9_]{2,40}$' ]] || echec "BASE_CIBLE invalide."
case $CIBLE in
  athly|test|admin|local|config|sample_mflix) echec "BASE_CIBLE interdite." ;;
esac

[[ -n $ARCHIVE && -f $ARCHIVE ]] || echec "indiquer le chemin de l'archive en argument."
[[ -f $ARCHIVE.sha256 ]] || echec "l'empreinte de l'archive est introuvable."
(cd "${ARCHIVE:h}" && shasum -a 256 -c "${ARCHIVE:t}.sha256" >/dev/null 2>&1) || echec "l'empreinte de l'archive ne correspond pas."

SOURCE=$(node "$SCRIPTS/base-archive.js" "$ARCHIVE") || echec "base de l'archive non détectée."
[[ $SOURCE =~ '^[A-Za-z0-9_-]+$' ]] || echec "nom de base inattendu dans l'archive."
print -r -- "base source : ${SOURCE}, base cible : ${CIBLE}"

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

# Nom de base de l'URI : absent ou exactement BASE_CIBLE (casse et espaces comptent), sinon refus.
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

# Connexion et contenu de la cible avant toute écriture.
documents=$(MONGO_URI_CONTROLE=$URI BASE_CIBLE=$CIBLE mongosh --nodb --quiet --eval 'const b = connect(process.env.MONGO_URI_CONTROLE); if (b.getName() !== process.env.BASE_CIBLE) throw new Error("base inattendue"); print(b.getCollectionNames().filter((n) => !n.startsWith("system.")).reduce((t, n) => t + b.getCollection(n).countDocuments(), 0))' 2>&1) \
  || echec "le cluster ne répond pas dans les ${DELAI_MS} ms." "$documents"
if [[ $documents != 0 && ${REMPLACER:-} != oui ]]; then
  echec "la base ${CIBLE} contient déjà ${documents} documents (REMPLACER=oui pour les remplacer)."
fi

sortie=$(mongorestore --config=<(printf 'uri: "%s"\n' "$URI") --gzip --archive="$ARCHIVE" \
  --nsInclude="${SOURCE}.*" --nsFrom="${SOURCE}.*" --nsTo="${CIBLE}.*" --drop 2>&1) \
  || echec "mongorestore a échoué." "$sortie"
print -r -- "$(mask "$(print -r -- "$sortie" | tail -1)")"

comptes=$(MONGO_URI_CONTROLE=$URI mongosh --nodb --quiet --file "$SCRIPTS/comptes.js" 2>&1) \
  || echec "le comptage a échoué." "$comptes"
print -r -- "$comptes"
