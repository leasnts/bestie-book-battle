/**
 * Route /report?id=… — signaler la note de quelqu'un, ou bloquer cette personne
 * (#234, App Store 1.2).
 *
 * Ouvert depuis le sélecteur de réactions d'une note (le drapeau). Toucher un
 * motif envoie le signalement : la note disparaît de mon carnet et la
 * modération est prévenue. En dessous, bloquer la personne fait disparaître
 * toutes ses notes. Personne n'est prévenu.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleEllipsisIcon, EyeOffIcon, FrownIcon, MegaphoneOffIcon, UserXIcon } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Button3D from '../components/Button3D';
import ChoiceRow from '../components/ui/ChoiceRow';
import SheetPage from '../components/ui/SheetPage';
import type { ReportReason } from '../services/supabase/moderation';
import { useAnnotationStore } from '../stores/annotationStore';
import { colors, spacing } from '../utils/constants';
import { feel } from '../utils/feel';
import { oops } from '../utils/notice';

const REASONS: { key: ReportReason; label: string; icon: typeof EyeOffIcon }[] = [
  { key: 'spoil', label: 'Spoil', icon: EyeOffIcon },
  { key: 'blessant', label: 'Blessant', icon: FrownIcon },
  { key: 'hors_sujet', label: 'Hors sujet ou pub', icon: MegaphoneOffIcon },
  { key: 'autre', label: 'Autre chose', icon: CircleEllipsisIcon },
];

export default function ReportRoute() {
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const note = useAnnotationStore((s) => s.notes.find((n) => n.id === id));
  const report = useAnnotationStore((s) => s.report);
  const block = useAnnotationStore((s) => s.block);
  const [busy, setBusy] = useState(false);
  const name = note?.author?.first_name || 'cette personne';

  // Le sheet du dessous montrait cette note : on referme les deux
  const close = () => (from ? router.dismiss(2) : router.back());

  const send = async (reason: ReportReason) => {
    if (!note || busy) return;
    setBusy(true);
    try {
      await report(note.id, reason);
      feel('valider');
      close();
    } catch (error) {
      oops('Note pas signalée', error, { retry: () => send(reason) });
    } finally {
      setBusy(false);
    }
  };

  const confirmBlock = () => {
    if (!note) return;
    Alert.alert(`Bloquer ${name} ?`, 'Ses notes disparaissent de ton carnet. Personne n’est prévenu', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Bloquer',
        style: 'destructive',
        onPress: async () => {
          try {
            await block(note.user_id);
            feel('valider');
            close();
          } catch (error) {
            oops('Pas bloqué', error);
          }
        },
      },
    ]);
  };

  return (
    <SheetPage title="Signaler" onBack={from ? () => router.back() : undefined}>
      {REASONS.map(({ key, label, icon: Icon }) => (
        <ChoiceRow
          key={key}
          single
          label={label}
          leading={<Icon size={20} color={colors.textSecondary} strokeWidth={2} />}
          selected={false}
          onPress={() => send(key)}
        />
      ))}
      <View style={styles.block}>
        <Button3D variant="secondary" icon={UserXIcon} onPress={confirmBlock} disabled={!note || busy}>
          {`Bloquer ${name}`}
        </Button3D>
      </View>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  block: {
    marginTop: spacing.lg,
  },
});
