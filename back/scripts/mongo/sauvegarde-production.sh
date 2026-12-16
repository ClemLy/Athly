#!/bin/zsh
# Sauvegarde de la base avec mongodump (#64). Aucun identifiant ni nom d'hôte dans ce fichier.
# L'URI et l'email sont demandés au clavier, sans écho, et ne sont écrits nulle part.
#   zsh back/scripts/mongo/sauvegarde-production.sh
# BASE_CIBLE=<base> sauvegarde cette base, avec les mêmes refus que les autres scripts
# (athly, test, bases système). Sans BASE_CIBLE, la base est celle de l'URI.
# L'archive porte le nom de la base : <base>-AAAA-MM-JJ-HHMM.gz.
# SAUVEGARDE_DIR remplace ~/AthlySauvegardes (essais uniquement).
# SAUVEGARDE_BASE_SUPPLEMENTAIRE=test archive aussi une seconde base du même cluster.

set +x
set -eu
set -o pipefail
umask 077

SCRIPTS=${0:A:h}
DEST=${SAUVEGARDE_DIR:-$HOME/AthlySauvegardes}
URI=''
MONGO_URI_CONTROLE=''
XP_EMAIL=''
HOTE_URI=''
UTILISATEUR_URI=''
SECRET_URI=''
ARCHIVE=''
ARCHIVE2=''
BASE2=${SAUVEGARDE_BASE_SUPPLEMENTAIRE:-}
FINI=0
CIBLE=${BASE_CIBLE:-}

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
  unset URI MONGO_URI_CONTROLE XP_EMAIL HOTE_URI UTILISATEUR_URI SECRET_URI SRC_DB 2>/dev/null || true
  if [[ $FINI -ne 1 ]]; then
    [[ -n $ARCHIVE && -f $ARCHIVE ]] && rm -f -- "$ARCHIVE" "$ARCHIVE.sha256"
    [[ -n $ARCHIVE2 && -f $ARCHIVE2 ]] && rm -f -- "$ARCHIVE2" "$ARCHIVE2.sha256"
  fi
  return $code
}
trap nettoyer EXIT
trap 'exit 130' INT TERM

echec() {
  print -r -- "ÉCHEC : $1" >&2
  [[ -n ${2:-} ]] && mask "$2" >&2
  exit 1
}

[[ -z $BASE2 || $BASE2 =~ '^[A-Za-z0-9_-]+$' ]] || echec "SAUVEGARDE_BASE_SUPPLEMENTAIRE : nom de base invalide."

if [[ -n $CIBLE ]]; then
  [[ $CIBLE =~ '^[a-z][a-z0-9_]{2,40}$' ]] || echec "BASE_CIBLE invalide."
  case $CIBLE in
    athly|test|admin|local|config|sample_mflix) echec "BASE_CIBLE interdite." ;;
  esac
fi

# a. Outils et dossier de destination
for outil in mongosh mongodump mongorestore; do
  command -v $outil >/dev/null || echec "$outil est introuvable (voir la procédure, section Outils)."
done

mkdir -p -- "$DEST"
chmod 700 "$DEST"
DEST=${DEST:A}
if git -C "$DEST" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echec "le dossier de destination est dans un dépôt Git."
fi

# b. Saisie sans écho
read -rs "URI?URI de la base (lecture seule) : "; print >&2
read -r "XP_EMAIL?Email du compte suivi : "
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

# Avec BASE_CIBLE, le nom de base de l'URI est absent ou identique.
if [[ -n $CIBLE ]]; then
  [[ $URI =~ '^(mongodb(\+srv)?://[^/?]+)/?([^/?]*)(\?.*)?$' ]] || echec "URI illisible."
  [[ -z ${match[3]} || ${match[3]} == "$CIBLE" ]] || echec "l'URI désigne une base autre que ${CIBLE}."
  URI="${match[1]}/${CIBLE}${match[4]:-}"
fi

# Sans nom de base dans l'URI, mongosh se connecte à la base « test » : on propose « athly ».
if [[ $URI =~ '^(mongodb(\+srv)?://[^/?]+)/?(\?.*)?$' ]]; then
  read -r "nom_base?Nom de la base absent de l'URI [athly] : "
  nom_base=${nom_base:-athly}
  URI="${match[1]}/${nom_base}${match[3]:-}"
fi

# c. Comptage à la source
horodatage=$(date +%Y-%m-%d-%H%M)
COMPTES=$DEST/comptes-source.txt
sortie=$(MONGO_URI_CONTROLE=$URI XP_EMAIL=$XP_EMAIL mongosh --nodb --quiet --file "$SCRIPTS/comptes.js" 2>&1) \
  || echec "le comptage a échoué." "$sortie"
print -r -- "$sortie" > "$COMPTES"
chmod 600 "$COMPTES"
grep -q '^users : ' "$COMPTES" || echec "la collection users est absente : mauvaise base ?"
SRC_DB=$(sed -n 's/^base : //p' "$COMPTES")
[[ -z $CIBLE || $SRC_DB == "$CIBLE" ]] || echec "la base comptée n'est pas ${CIBLE}."

# d. Sauvegarde
nom_archive=$SRC_DB-$horodatage.gz
ARCHIVE=$DEST/$nom_archive
[[ ! -e $ARCHIVE ]] || echec "l'archive $ARCHIVE existe déjà."
sortie_dump=$(mongodump --config=<(printf 'uri: "%s"\n' "$URI") --db="$SRC_DB" --gzip --archive="$ARCHIVE" 2>&1) \
  || echec "mongodump a échoué." "$sortie_dump"
chmod 600 "$ARCHIVE"

# e. Empreinte
(cd "$DEST" && shasum -a 256 "$nom_archive" > "$nom_archive.sha256")
chmod 600 "$ARCHIVE.sha256"

# f. Comptage du plancher d'XP
plancher=$(MONGO_URI_CONTROLE=$URI mongosh --nodb --quiet --file "$SCRIPTS/plancher-xp.js" 2>&1) \
  || echec "le comptage du plancher a échoué." "$plancher"

# f ter. Seconde base, archive séparée
if [[ -n $BASE2 ]]; then
  [[ $BASE2 != "$SRC_DB" ]] || echec "la base supplémentaire est la base principale."
  [[ $URI =~ '^(mongodb(\+srv)?://[^/?]+)/[^?]*(\?.*)?$' ]] || echec "URI illisible."
  uri2="${match[1]}/${BASE2}${match[3]:-}"
  ARCHIVE2=$DEST/athly-$BASE2-$horodatage.gz
  [[ ! -e $ARCHIVE2 ]] || echec "l'archive $ARCHIVE2 existe déjà."
  sortie_dump2=$(mongodump --config=<(printf 'uri: "%s"\n' "$uri2") --db="$BASE2" --gzip --archive="$ARCHIVE2" 2>&1) \
    || echec "mongodump de la base $BASE2 a échoué." "$sortie_dump2"
  chmod 600 "$ARCHIVE2"
  (cd "$DEST" && shasum -a 256 "athly-$BASE2-$horodatage.gz" > "athly-$BASE2-$horodatage.gz.sha256")
  chmod 600 "$ARCHIVE2.sha256"
  unset uri2 sortie_dump2
fi

# f bis. Base « test » : comptage seul, pas d'archive
compte_test=''
if [[ -z $CIBLE && $SRC_DB != test && $URI =~ '^(mongodb(\+srv)?://[^/?]+)/[^?]*(\?.*)?$' ]]; then
  uri_test="${match[1]}/test${match[3]:-}"
  if sortie_test=$(MONGO_URI_CONTROLE=$uri_test mongosh --nodb --quiet --file "$SCRIPTS/comptes.js" 2>/dev/null); then
    compte_test=$(print -r -- "$sortie_test" | sed -n 's/^\([^ ]*\) : \([0-9]*\) documents.*/\1 : \2 documents/p')
  fi
  unset uri_test sortie_test
fi

FINI=1

# h. Résumé à copier
taille=$(du -h "$ARCHIVE" | cut -f1 | tr -d ' ')
print
print "===== RÉSUMÉ À COPIER ====="
print "$(<"$COMPTES")"
print "archive : $nom_archive, taille $taille"
print "mongodump : succès"
[[ -n $ARCHIVE2 ]] && print "archive base $BASE2 : athly-$BASE2-$horodatage.gz, taille $(du -h "$ARCHIVE2" | cut -f1 | tr -d ' '), mongodump : succès"
print "$plancher"
if [[ -z $CIBLE ]]; then
  print "base test (comptage seul) :"
  print "${compte_test:-aucune collection}"
fi
print "===== FIN ====="
# g. Les variables sont supprimées par le trap à la sortie.
