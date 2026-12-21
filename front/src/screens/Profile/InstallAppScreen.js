import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { NotificationBanner } from '../../components/common';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';

// ─── Installer l'application (#197) ───────────────────────────────────────────
// Une seule page pour tous les cas : app déjà installée, invite du navigateur,
// guide iPhone et iPad, navigateur de l'iPhone qui ne permet pas l'installation,
// Android sans invite, ordinateur.

// Les illustrations répètent le texte de l'étape : masquées aux lecteurs d'écran.
const DECORATIVE = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true };

function Step({ n, title, children }) {
  return (
    <View style={s.step}>
      <View style={s.stepHead}>
        <View style={s.stepBadge} {...DECORATIVE}><Text style={s.stepN}>{n}</Text></View>
        <Text style={s.stepTitle} accessibilityLabel={`Étape ${n} : ${title}`}>{title}</Text>
      </View>
      {children ? <View style={s.illustration} {...DECORATIVE}>{children}</View> : null}
    </View>
  );
}

function Highlight({ children, style }) {
  return <View style={[s.highlight, style]}>{children}</View>;
}

function SafariToolbar() {
  return (
    <View style={s.toolbar}>
      <Ionicons name="chevron-back" size={18} color={Colors.textMuted} />
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      <Highlight><Ionicons name="share-outline" size={20} color={Colors.primary} /></Highlight>
      <Ionicons name="book-outline" size={18} color={Colors.textMuted} />
      <Ionicons name="copy-outline" size={18} color={Colors.textMuted} />
    </View>
  );
}

function ShareMenu() {
  return (
    <View style={s.menu}>
      <View style={s.menuRow}>
        <Text style={s.menuTxt}>Copier</Text>
        <Ionicons name="copy-outline" size={16} color={Colors.textMuted} />
      </View>
      <Highlight style={s.menuRowHi}>
        <Text style={s.menuTxtHi}>Sur l'écran d'accueil</Text>
        <View style={s.plusSquare}><Ionicons name="add" size={13} color={Colors.textPrimary} /></View>
      </Highlight>
    </View>
  );
}

function AddHeader() {
  return (
    <View style={s.addHeader}>
      <Text style={s.menuTxt}>Annuler</Text>
      <Text style={s.addTitle}>Sur l'écran d'accueil</Text>
      <Highlight><Text style={s.addBtn}>Ajouter</Text></Highlight>
    </View>
  );
}

function AndroidMenu() {
  return (
    <View style={s.menu}>
      <View style={s.menuRow}>
        <Text style={s.menuTxt}>Nouvel onglet</Text>
      </View>
      <Highlight style={s.menuRowHi}>
        <Ionicons name="phone-portrait-outline" size={15} color={Colors.textPrimary} />
        <Text style={s.menuTxtHi}>Installer l'application</Text>
      </Highlight>
    </View>
  );
}

function IOSGuide() {
  return (
    <View style={s.steps}>
      <Step n={1} title="Touche Partager, en bas de l'écran (en haut sur iPad). Si tu ne le vois pas, touche d'abord ···.">
        <SafariToolbar />
      </Step>
      <Step n={2} title="Fais défiler et choisis « Sur l'écran d'accueil ».">
        <ShareMenu />
      </Step>
      <Step n={3} title="Touche Ajouter, en haut à droite. Athly apparaît sur ton écran d'accueil.">
        <AddHeader />
      </Step>
    </View>
  );
}

function AndroidGuide() {
  return (
    <View style={s.steps}>
      <Step n={1} title="Dans Chrome, touche ⋮ en haut à droite." />
      <Step n={2} title="Choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».">
        <AndroidMenu />
      </Step>
      <Step n={3} title="Confirme. Athly apparaît avec tes autres applications." />
    </View>
  );
}

function CopyAddress() {
  const url = typeof window !== 'undefined' ? window.location.origin : '';
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Presse-papiers indisponible : l'adresse reste affichée et sélectionnable
    }
  };
  return (
    <View style={s.copyWrap}>
      <Text style={s.address} selectable>{url.replace(/^https?:\/\//, '')}</Text>
      <TouchableOpacity
        style={s.secondaryBtn}
        onPress={copy}
        accessibilityRole="button"
        accessibilityLabel="Copier l'adresse d'Athly"
        activeOpacity={0.8}
      >
        <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={Colors.textPrimary} />
        <Text style={s.secondaryTxt}>{copied ? 'Adresse copiée' : 'Copier l\'adresse'}</Text>
      </TouchableOpacity>
      <Text style={s.srOnly} accessibilityLiveRegion="polite">{copied ? 'Adresse copiée' : ''}</Text>
    </View>
  );
}

export default function InstallAppScreen() {
  const { state, promptInstall } = useInstallPrompt();
  const [result, setResult] = useState(null);

  const install = async () => {
    const outcome = await promptInstall();
    setResult(outcome);
  };

  return (
    <ScrollView style={s.bg} contentContainerStyle={s.content}>
      {state === 'installed' ? (
        <View style={s.card}>
          <Ionicons name="checkmark-circle" size={28} color={Colors.success} {...DECORATIVE} />
          <Text style={s.title} accessibilityRole="header">Athly est installée</Text>
          <Text style={s.body}>
            Tu utilises l'application depuis ton écran d'accueil. Il n'y a rien d'autre à faire.
          </Text>
        </View>
      ) : (
        <>
          <Text style={s.title} accessibilityRole="header">Installe Athly sur ton téléphone</Text>
          <Text style={s.body}>
            Athly s'ouvre alors depuis ton écran d'accueil, en plein écran, comme une autre
            application. C'est gratuit et ça ne prend que quelques secondes.
          </Text>

          {state === 'prompt' && (
            <TouchableOpacity style={s.primaryBtn} onPress={install} accessibilityRole="button" activeOpacity={0.85}>
              <Ionicons name="download-outline" size={18} color="#fff" {...DECORATIVE} />
              <Text style={s.primaryTxt}>Installer Athly</Text>
            </TouchableOpacity>
          )}
          {result === 'accepted' && <NotificationBanner type="success" message="Installation lancée. Athly va apparaître sur ton écran d'accueil." />}
          {result === 'dismissed' && <NotificationBanner type="info" message="Pas de souci. Tu pourras l'installer plus tard depuis cette page." />}

          {state === 'ios-safari' && <IOSGuide />}

          {state === 'ios-other' && (
            <>
              <NotificationBanner
                type="warning"
                message="Ce navigateur ne permet pas d'installer Athly. Ouvre cette page dans Safari."
              />
              <Text style={s.subTitle} accessibilityRole="header">Ouvrir la page dans Safari</Text>
              <Text style={s.body}>
                Dans une application comme Instagram ou Facebook, touche ··· ou le bouton de partage,
                puis « Ouvrir dans Safari ». Sinon, copie l'adresse et colle-la dans Safari.
              </Text>
              <CopyAddress />
              <Text style={s.subTitle} accessibilityRole="header">Puis, dans Safari</Text>
              <IOSGuide />
            </>
          )}

          {state === 'android-manual' && (
            <>
              <AndroidGuide />
              <Text style={s.note}>Si tu ne trouves pas ce choix, ouvre cette page dans Chrome.</Text>
            </>
          )}

          {state === 'desktop-manual' && (
            <>
              <Text style={s.body}>
                Athly est pensée pour le téléphone : ouvre cette adresse sur ton téléphone,
                puis reviens sur cette page depuis les réglages.
              </Text>
              <CopyAddress />
              <Text style={s.note}>
                Sur ordinateur, Chrome et Edge peuvent aussi l'installer avec l'icône
                d'installation à droite de la barre d'adresse.
              </Text>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  bg: { flex: 1, backgroundColor: Colors.backgroundDeep },
  content: { padding: 20, paddingBottom: 48, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },

  card: {
    backgroundColor: Colors.cardDeep, borderRadius: 18, borderWidth: 1, borderColor: Colors.separator,
    padding: 20, gap: 10, alignItems: 'flex-start',
  },
  title: { color: Colors.textPrimary, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  subTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700', marginTop: 8 },
  body: { color: Colors.textSecondary, fontSize: 15, lineHeight: 22 },
  note: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },

  primaryBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primary, minHeight: 52, borderRadius: 14, marginTop: 4,
  },
  primaryTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: Colors.separator,
    backgroundColor: 'rgba(255,255,255,0.04)', paddingHorizontal: 16,
  },
  secondaryTxt: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  copyWrap: { gap: 10 },
  address: { color: Colors.primary, fontSize: 15, fontWeight: '700' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },

  steps: { gap: 12 },
  step: {
    backgroundColor: Colors.cardDeep, borderRadius: 16, borderWidth: 1, borderColor: Colors.separator,
    padding: 16, gap: 12,
  },
  stepHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepBadge: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(254,116,57,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  stepN: { color: Colors.primary, fontSize: 13, fontWeight: '800' },
  stepTitle: { flex: 1, color: Colors.textPrimary, fontSize: 15, lineHeight: 22 },

  illustration: { alignItems: 'center' },
  highlight: {
    borderWidth: 2, borderColor: Colors.primary, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4,
  },
  toolbar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, paddingVertical: 8,
  },
  menu: {
    alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 6, gap: 4,
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 8 },
  menuRowHi: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  menuTxt: { color: Colors.textSecondary, fontSize: 14 },
  menuTxtHi: { flex: 1, color: Colors.textPrimary, fontSize: 14, fontWeight: '600' },
  plusSquare: {
    width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: Colors.textPrimary,
    alignItems: 'center', justifyContent: 'center',
  },
  addHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10,
  },
  addTitle: { color: Colors.textPrimary, fontSize: 13, fontWeight: '600' },
  addBtn: { color: '#5AB0FF', fontSize: 14, fontWeight: '700' },
});
