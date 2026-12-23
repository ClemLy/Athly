import React, { useEffect, useState } from 'react';
import { ActionSheetModal, ConfirmModal } from '../common';
import ReportModal from './ReportModal';
import { blockUser, reportUser } from '../../services';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/errorMessages';

const FAILED = "L'action n'a pas abouti. Réessaie dans un instant.";

// ─── BlockReportSheet ─────────────────────────────────────────────────────────
// Menu « Signaler / Bloquer » d'un compte, avec la confirmation du blocage et
// le formulaire de signalement.
//
// Props :
//   user       { _id, pseudo } | null, null = fermé
//   onClose    () => void
//   onBlocked  () => void, après un blocage réussi

export default function BlockReportSheet({ user, onClose, onBlocked }) {
  const { showToast } = useToast();
  const [step, setStep] = useState('menu');
  const [sending, setSending] = useState(false);

  useEffect(() => { if (user) setStep('menu'); }, [user]);

  if (!user) return null;
  const pseudo = user.pseudo ?? 'ce compte';

  const run = async (action, message, after) => {
    if (sending) return;
    setSending(true);
    try {
      await action();
      showToast(message, 'success');
      onClose();
      after?.();
    } catch (error) {
      if (!error.isSessionExpired) showToast(getErrorMessage(error, FAILED), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <ActionSheetModal
        visible={step === 'menu'}
        title={pseudo}
        options={[
          { label: 'Signaler', onPress: () => setStep('report') },
          { label: 'Bloquer', destructive: true, onPress: () => setStep('block') },
        ]}
        onClose={onClose}
        keepOpenOnChoice
      />
      <ConfirmModal
        visible={step === 'block'}
        icon="ban-outline"
        title={`Bloquer ${pseudo} ?`}
        body={`Votre amitié ou la demande en attente sera supprimée. Vous ne pourrez plus vous trouver, vous inviter ni vous secouer. Cette personne ne sera pas prévenue. Tu peux débloquer son compte dans les réglages.`}
        confirmLabel="Bloquer"
        destructive
        onConfirm={() => run(() => blockUser(user._id), 'Compte bloqué.', onBlocked)}
        onCancel={onClose}
      />
      <ReportModal
        visible={step === 'report'}
        pseudo={pseudo}
        sending={sending}
        onSend={(reason, text) => run(() => reportUser(user._id, reason, text), 'Signalement envoyé.')}
        onClose={onClose}
      />
    </>
  );
}
