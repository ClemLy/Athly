#!/usr/bin/env bash
# Essai local de nettoyer-entrees-debug.js sur des données fictives.
# Démarre son propre mongod sur un dossier temporaire, ne se connecte à aucune autre base,
# arrête et supprime tout à la fin.
#   MONGOD=/chemin/vers/mongod bash back/scripts/mongo/essai-nettoyer-entrees-debug.sh
# À lancer depuis la racine du dépôt.
set -u
MONGOD=${MONGOD:-mongod}
PORT=${PORT_ESSAI:-27913}
RACINE=$(pwd)
SCRIPT=back/scripts/mongo/nettoyer-entrees-debug.js
[[ -f $SCRIPT ]] || { echo "Lancer depuis la racine du dépôt"; exit 2; }

TMP=$(mktemp -d)
chmod 700 "$TMP"
mkdir -p "$TMP/db" "$TMP/sauv" "$TMP/vide"
PID=$("$MONGOD" --dbpath "$TMP/db" --port "$PORT" --bind_ip 127.0.0.1 --fork --logpath "$TMP/log.txt" | sed -n 's/forked process: //p')
[[ -n $PID ]] || { echo "mongod n'a pas démarré"; rm -rf "$TMP"; exit 2; }
fin() { kill "$PID" 2>/dev/null; sleep 1; rm -rf "$TMP"; }
trap fin EXIT

BASE=athly_essai
URI="mongodb://127.0.0.1:$PORT/$BASE"
JOUR=$(date +%Y-%m-%d)
echo fictif > "$TMP/sauv/athly-$JOUR-0900.gz"
(cd "$TMP/sauv" && shasum -a 256 "athly-$JOUR-0900.gz" > "athly-$JOUR-0900.gz.sha256")

# Valeurs attendues calculées avec les mêmes formules que le serveur.
niveau() { node -e "console.log(require('$RACINE/back/utils/levelHelpers').levelFromXP($1))"; }
NIV_A=$(niveau 2000)
NIV_B=$(niveau 500)
NIV_C=$(niveau 400)
NIV_F=$(niveau 1852)

mongosh --quiet "$URI" >/dev/null <<'JS'
const compte = (email, xp, xpFloor, level) => db.users.insertOne({ email, xp, xpFloor, level, rank: 'Novice' }).insertedId;
const log = (user, id, name, xp) => ({ user, kind: 'logs', clientId: id, data: { id, name, xpEarned: xp }, deleted: false });
const A = compte('a@exemple.fr', 6800, 6800, 31);
const B = compte('b@exemple.fr', 3000, 3000, 20);
const C = compte('c@exemple.fr', 900, null, 5);
const D = compte('d@exemple.fr', 800, 800, 6);
const E = compte('e@exemple.fr', 6800, 6800, 31);
for (const [u, p] of [[A, 'a'], [B, 'b'], [C, 'c'], [D, 'd'], [E, 'e']]) {
  const reel = { a: 2000, b: 500, c: 400, d: 300, e: 2000 }[p];
  const test = { a: 5000, b: 5000, c: 500, d: 100, e: 5000 }[p];
  db.clouditems.insertMany([
    log(u, `${p}-1`, 'Séance Push', reel),
    log(u, `${p}-2`, '[DEBUG:XP]', test),
    log(u, `${p}-3`, '[DEBUG:SESSION]', 150),
    log(u, `${p}-4`, '[DEBUG:STREAK]', 0),
  ]);
}
const F = compte('f@exemple.fr', 6852, 6800, 31);
db.clouditems.insertMany([
  log(F, 'f-1', 'Séance Push', 1000),
  log(F, 'f-2', '[DEBUG:XP]', 5000),
  log(F, 'log-account-xp', 'XP déjà gagnée sur ton compte', 5800),
  { user: F, kind: 'logs', clientId: 'f-3', data: { id: 'f-3', name: 'Séance Pull', xpEarned: 52, aboveFloor: true }, deleted: false },
]);
JS

OK=0; KO=0
verifie() { # libellé, attendu, obtenu
  if [[ "$2" == "$3" ]]; then OK=$((OK+1)); echo "  ok  $1"; else KO=$((KO+1)); echo "  KO  $1 (attendu $2, obtenu $3)"; fi
}
lire() { mongosh --quiet "$URI" --eval "$1"; }
etat() { lire "const u=db.users.findOne({email:'$1@exemple.fr'}); print([u.xp,u.xpFloor,u.level].join('/'))"; }
actives() { lire "print(db.clouditems.countDocuments({deleted:false,'data.name':{\$in:['[DEBUG:XP]','[DEBUG:SESSION]','[DEBUG:REPS]','[DEBUG:STREAK]']},user:db.users.findOne({email:'$1@exemple.fr'})._id}))"; }
lancer() { # compte, variables...
  local compte=$1; shift
  env MONGO_URI_CONTROLE="$URI" COMPTE_EMAIL="$compte@exemple.fr" BASE_CIBLE=$BASE SAUVEGARDE_DIR="$TMP/sauv" "$@" \
    mongosh --nodb --quiet --file "$SCRIPT" 2>&1
}

echo "dry-run avec OPTION_XP=2 : rien ne change"
lancer a OPTION_XP=2 | grep -q "rien n'a été modifié"; verifie "message de dry-run" 0 $?
verifie "XP, plancher, niveau inchangés" "6800/6800/31" "$(etat a)"
verifie "entrées de test toujours actives" 3 "$(actives a)"

echo "option 2 appliquée sur un compte avec plancher (XP de test : 5000 + 150)"
lancer a OPTION_XP=2 APPLIQUER=oui >/dev/null
verifie "XP = somme des vraies séances, plancher réduit, niveau recalculé" "2000/1650/$NIV_A" "$(etat a)"
verifie "entrées de test marquées" 0 "$(actives a)"
lancer a OPTION_XP=2 APPLIQUER=oui | grep -q "rien à marquer"; verifie "seconde passe sans effet" 0 $?
verifie "état inchangé après la seconde passe" "2000/1650/$NIV_A" "$(etat a)"

echo "option 2 : plancher jamais sous zéro"
lancer b OPTION_XP=2 APPLIQUER=oui >/dev/null
verifie "plancher à 0, XP = vraies séances" "500/0/$NIV_B" "$(etat b)"

echo "option 2 : compte sans plancher"
lancer c OPTION_XP=2 APPLIQUER=oui >/dev/null
verifie "plancher resté vide, XP = vraies séances" "400//$NIV_C" "$(etat c)"

echo "option 2 : complément ignoré, nouveau gain gardé (décision 0004)"
lancer f OPTION_XP=2 APPLIQUER=oui >/dev/null
verifie "plancher réduit, XP = plancher + nouveau gain" "1852/1800/$NIV_F" "$(etat f)"

echo "sans OPTION_XP : XP et plancher ne bougent pas"
lancer e APPLIQUER=oui >/dev/null
verifie "entrées marquées, XP inchangée" "6800/6800/31" "$(etat e)"
verifie "entrées de test marquées" 0 "$(actives e)"

echo "un autre compte n'est pas touché"
verifie "compte non ciblé inchangé" "800/800/6" "$(etat d)"
verifie "ses entrées de test restent actives" 3 "$(actives d)"

echo "refus"
refus() { # libellé, motif attendu, variables...
  local lib=$1 motif=$2; shift 2
  local sortie; sortie=$(env "$@" mongosh --nodb --quiet --file "$SCRIPT" 2>&1)
  if grep -q "$motif" <<<"$sortie"; then OK=$((OK+1)); echo "  ok  $lib"; else KO=$((KO+1)); echo "  KO  $lib (sortie : $(head -2 <<<"$sortie" | tr '\n' ' '))"; fi
}
B="MONGO_URI_CONTROLE=$URI COMPTE_EMAIL=d@exemple.fr SAUVEGARDE_DIR=$TMP/sauv"
refus "OPTION_XP différente de 2" "OPTION_XP vaut 2" $B BASE_CIBLE=$BASE OPTION_XP=3
refus "base athly" "BASE_CIBLE invalide" $B BASE_CIBLE=athly
refus "base test" "BASE_CIBLE invalide" $B BASE_CIBLE=test
refus "URI d'une autre base" "ne correspond pas" $B BASE_CIBLE=athly_staging
refus "compte inconnu" "Compte introuvable" MONGO_URI_CONTROLE=$URI COMPTE_EMAIL=inconnu@exemple.fr SAUVEGARDE_DIR=$TMP/sauv BASE_CIBLE=$BASE
refus "compte absent" "Définir COMPTE_EMAIL" MONGO_URI_CONTROLE=$URI COMPTE_EMAIL= SAUVEGARDE_DIR=$TMP/sauv BASE_CIBLE=$BASE
refus "sans archive du jour" "Aucune archive" MONGO_URI_CONTROLE=$URI COMPTE_EMAIL=d@exemple.fr SAUVEGARDE_DIR=$TMP/vide BASE_CIBLE=$BASE APPLIQUER=oui OPTION_XP=2
echo changé >> "$TMP/sauv/athly-$JOUR-0900.gz"
refus "empreinte différente" "Empreinte de l'archive du jour différente" $B BASE_CIBLE=$BASE APPLIQUER=oui OPTION_XP=2
verifie "compte non ciblé toujours inchangé après les refus" "800/800/6" "$(etat d)"

echo "$OK réussis, $KO en échec"
[[ $KO -eq 0 ]]
