import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '../../constants/theme';
import { NotificationBanner } from '../../components/common';
import OTPCodeInput from '../../components/inputs/OTPCodeInput';
import { verifyEmail, resendVerificationEmail } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../utils/errorMessages';
import AuthInput from '../../components/inputs/AuthInput';
import { readPendingEmail, clearPendingEmail } from '../../utils/pendingEmail';
import {
  RESEND_DELAY_SECONDS, MAIL_NOT_SENT_MESSAGE, NOTHING_RECEIVED_TIPS,
  validityText, mailNotSent, resendButtonState,
} from '../../utils/verificationMail';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CODE_LENGTH = 6;

// ─── Écran ────────────────────────────────────────────────────────────────────
export default function EmailVerificationScreen({ navigation, route }) {
  // L'adresse vient de l'écran précédent, ou du stockage après un
  // rechargement de la page ; sinon on la demande.
  const [email, setEmail] = useState(route?.params?.email || '');
  const [askEmail, setAskEmail] = useState(false);
  const fromLogin = route?.params?.fromLogin || false;
  const [mailError, setMailError] = useState(Boolean(route?.params?.mailNotSent));

  useEffect(() => {
    if (email) return;
    readPendingEmail().then((saved) => { if (saved) setEmail(saved); else setAskEmail(true); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { signIn } = useAuth();

  const [code,      setCode]      = useState('');
  const [loading,   setLoading]   = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_DELAY_SECONDS);
  const [error,     setError]     = useState('');
  const [errType,   setErrType]   = useState('error');
  const [success,   setSuccess]   = useState('');

  // Compte à rebours avant de pouvoir redemander un code
  useEffect(() => {
    if (countdown <= 0) return undefined;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleVerify = async (submitted = code) => {
    const cleanCode = submitted.replace(/[^0-9]/g, '');
    if (!EMAIL_RE.test(email.trim())) {
      setErrType('error');
      setError('Entre l\'adresse email de ton compte.');
      return;
    }
    if (cleanCode.length < CODE_LENGTH) {
      setErrType('error');
      setError('Entre les 6 chiffres du code reçu par email.');
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await verifyEmail(email.trim(), cleanCode);
      if (res?.token) {
        clearPendingEmail();
        await signIn(res.token, true);
      } else {
        navigation.navigate('Auth');
      }
    } catch (err) {
      const errCode = err?.data?.code;
      if (errCode === 'ALREADY_VERIFIED') {
        navigation.navigate('Auth');
        return;
      }
      if (errCode === 'CODE_EXPIRED' || errCode === 'TOO_MANY_ATTEMPTS') setCode('');
      setErrType(err?.network ? 'warning' : 'error');
      setError(getErrorMessage(err, 'La vérification n\'a pas abouti. Réessaie dans un instant.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    try {
      setResending(true);
      setError('');
      setSuccess('');
      if (!EMAIL_RE.test(email.trim())) {
        setErrType('error');
        setError('Entre l\'adresse email de ton compte pour recevoir un code.');
        return;
      }
      const res = await resendVerificationEmail(email.trim());
      setCountdown(RESEND_DELAY_SECONDS);
      if (mailNotSent(res)) {
        setMailError(true);
        return;
      }
      setMailError(false);
      setCode('');
      setSuccess('Nouveau code envoyé. Seul le dernier code reçu fonctionne.');
    } catch (err) {
      setErrType('warning');
      setError(getErrorMessage(err, 'L\'envoi du code n\'a pas abouti. Réessaie dans un instant.'));
    } finally {
      setResending(false);
    }
  };

  const resendState = resendButtonState(countdown);

  return (
    <SafeAreaView style={s.safeArea} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.backgroundDeep} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.iconWrap}>
            <Ionicons name="mail-unread-outline" size={34} color={Colors.primary} />
          </View>

          <Text style={s.title} accessibilityRole="header">Confirme ton email</Text>
          {askEmail ? (
            <>
              <Text style={s.subtitle}>Entre ton adresse et le code à 6 chiffres reçu par email.</Text>
              <View style={s.emailField}>
                <AuthInput
                  label="Email"
                  icon="mail-outline"
                  placeholder="nom@exemple.fr"
                  value={email}
                  onChangeText={(v) => { setEmail(v); if (error) setError(''); }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  inputMode="email"
                />
              </View>
            </>
          ) : (
            <Text style={s.subtitle}>
              Entre le code à 6 chiffres envoyé à{'\n'}
              <Text style={s.emailHighlight}>{email}</Text>
            </Text>
          )}
          <Text style={s.validity}>{validityText()}</Text>

          {fromLogin && (
            <NotificationBanner
              message={mailError
                ? 'Ton compte n\'est pas encore confirmé.'
                : 'Ton compte n\'est pas encore confirmé. Un code t\'a été envoyé par email.'}
              type="info"
            />
          )}
          {mailError ? <NotificationBanner message={MAIL_NOT_SENT_MESSAGE} type="warning" /> : null}

          <OTPCodeInput
            value={code}
            onChange={(v) => { setCode(v); if (error) setError(''); }}
            onComplete={(full) => handleVerify(full)}
            disabled={loading}
            hasError={!!error && errType === 'error'}
            autoFocus={!askEmail}
          />

          {error   ? <NotificationBanner message={error} type={errType} /> : null}
          {success ? <NotificationBanner message={success} type="success" /> : null}

          <TouchableOpacity
            style={s.primaryBtn}
            onPress={() => handleVerify()}
            disabled={loading}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityState={{ busy: loading, disabled: loading }}
          >
            {loading
              ? <ActivityIndicator color={Colors.backgroundDeep} />
              : <Text style={s.btnText}>Confirmer</Text>
            }
          </TouchableOpacity>

          <View style={s.help}>
            <Text style={s.helpTitle} accessibilityRole="header">Je n'ai rien reçu</Text>
            {NOTHING_RECEIVED_TIPS.map((tip) => (
              <View key={tip} style={s.tipRow}>
                <Text style={s.tipBullet} importantForAccessibility="no" accessibilityElementsHidden>•</Text>
                <Text style={s.tipText}>{tip}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={s.resendBtn}
            onPress={handleResend}
            disabled={resendState.disabled || resending}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={resendState.a11y}
            accessibilityState={{ disabled: resendState.disabled || resending, busy: resending }}
          >
            {resending ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={resendState.disabled ? s.resendDisabled : s.resendActive}>{resendState.label}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={s.changeEmailBtn}
            onPress={() => navigation.navigate('Register')}
            accessibilityRole="link"
          >
            <Text style={s.changeEmailText}>Ce n'est pas ma bonne adresse</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.backgroundDeep },
  content: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 56,
    paddingBottom: 40,
    alignItems: 'center',
  },

  iconWrap: {
    width: 88, height: 88, borderRadius: 26,
    backgroundColor: 'rgba(254, 116, 57, 0.1)',
    borderWidth: 1, borderColor: 'rgba(254, 116, 57, 0.18)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 24,
  },

  title: {
    color: Colors.textPrimary, fontSize: 26, fontWeight: '700',
    letterSpacing: -0.5, textAlign: 'center', marginBottom: 12,
  },
  subtitle: {
    color: Colors.textSecondary, fontSize: 15, textAlign: 'center', lineHeight: 22,
  },
  emailHighlight: { color: Colors.textPrimary, fontWeight: '600' },
  emailField: { alignSelf: 'stretch', marginTop: 18 },

  primaryBtn: {
    width: '100%', backgroundColor: Colors.primary, height: 56, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center', marginTop: 16, marginBottom: 8,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
  },
  btnText:      { color: Colors.backgroundDeep, fontSize: 16, fontWeight: '700', letterSpacing: 0.4 },

  resendBtn:      { paddingVertical: 14, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  resendActive:   { color: Colors.primary, fontSize: 14, fontWeight: '600' },
  resendDisabled: { color: Colors.textMuted, fontSize: 14 },

  changeEmailBtn:  { paddingVertical: 12, marginTop: 4 },
  changeEmailText: { color: Colors.textSecondary, fontSize: 13.5, textDecorationLine: 'underline' },

  validity: {
    color: Colors.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20, marginTop: 8,
  },

  help: { alignSelf: 'stretch', marginTop: 16, paddingHorizontal: 4 },
  helpTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600', marginBottom: 6 },
  tipRow: { flexDirection: 'row', marginTop: 4 },
  tipBullet: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20, width: 14 },
  tipText: { flex: 1, color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
});
