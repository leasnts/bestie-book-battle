/**
 * Route /reactions/[id] — le sélecteur complet des réactions d'une note.
 *
 * Sheet iOS natif, ouvert par « … » sous une note quand les six emojis rapides
 * ne suffisent pas. Un toucher réagit (ou retire ma réaction) et ferme.
 *
 * La note de quelqu'un d'autre : le drapeau de l'en-tête la signale (#234).
 *
 * Mes réactions déjà posées sont entourées : on voit tout de suite ce qu'un
 * nouveau toucher retirera. Mise en page : `SheetPage`, commune à tous les sheets.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { FlagIcon } from 'lucide-react-native';
import EmojiGrid from '../../components/ui/EmojiGrid';
import GlassButton from '../../components/ui/GlassButton';
import SheetPage from '../../components/ui/SheetPage';
import { useAnnotationStore } from '../../stores/annotationStore';
import { useAuthStore } from '../../stores/authStore';
import { spacing } from '../../utils/constants';
import { useShallow } from 'zustand/react/shallow';

export default function ReactionsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore(useShallow((s) => ({ user: s.user })));
  const note = useAnnotationStore((s) => s.notes.find((n) => n.id === id));
  const toggleReaction = useAnnotationStore((s) => s.toggleReaction);
  const markRead = useAnnotationStore((s) => s.markRead);

  const mine = new Set(
    (note?.reactions ?? []).filter((r) => r.user_id === user?.id).map((r) => r.emoji),
  );

  const react = useCallback(
    (emoji: string) => {
      if (!note || !user?.id) return;
      toggleReaction(note.id, user.id, emoji);
      if (note.user_id !== user.id) markRead(note.id, user.id);
      router.back();
    },
    [note, user?.id, toggleReaction, markRead, router],
  );

  return (
    <SheetPage
      title="Réagir"
      fit={false}
      contentContainerStyle={styles.content}
      // La note de quelqu'un d'autre : la signaler, ou bloquer la personne (#234)
      actions={
        note && user?.id && note.user_id !== user.id ? (
          <GlassButton
            icon={FlagIcon}
            accessibilityLabel="Signaler la note"
            onPress={() => router.push({ pathname: '/report', params: { id: note.id, from: 'reactions' } })}
          />
        ) : undefined
      }
    >
      <EmojiGrid onPick={react} selected={mine} selectedHint="Retire ma réaction" />
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing['4xl'],
  },
});
