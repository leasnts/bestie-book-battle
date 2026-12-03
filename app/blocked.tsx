/**
 * Route /blocked — les personnes que j'ai bloquées (#234), depuis les réglages.
 *
 * Débloquer fait revenir leurs notes au prochain chargement du carnet.
 */

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Button3D from '../components/Button3D';
import SheetPage from '../components/ui/SheetPage';
import { SettingsCard } from '../components/ui/SettingsRows';
import { StitchLine } from '../components/ui/Stitch';
import { getBlockedPeople, unblockUser, type BlockedPerson } from '../services/supabase/moderation';
import { colors, fonts, fontSize, spacing } from '../utils/constants';
import { oops } from '../utils/notice';

const DEFAULT_AVATAR = require('../assets/images/profile_picture_default.png');
const AVATAR = 36;

export default function BlockedRoute() {
  const router = useRouter();
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);

  useEffect(() => {
    getBlockedPeople()
      .then(setPeople)
      .catch((error) => {
        setPeople([]);
        oops('Liste pas chargée', error);
      });
  }, []);

  const unblock = async (person: BlockedPerson) => {
    const before = people;
    setPeople((list) => (list ?? []).filter((p) => p.id !== person.id));
    try {
      await unblockUser(person.id);
    } catch (error) {
      setPeople(before);
      oops('Pas débloqué', error);
    }
  };

  return (
    <SheetPage title="Bloquées" onBack={() => router.back()}>
      {people && people.length === 0 && <Text style={styles.empty}>Personne</Text>}
      {people && people.length > 0 && (
        <SettingsCard>
          {people.map((person, index) => (
            <React.Fragment key={person.id}>
              {index > 0 && <StitchLine />}
              <View style={styles.row}>
                <Image
                  source={person.photoUrl?.startsWith('http') ? { uri: person.photoUrl } : DEFAULT_AVATAR}
                  style={styles.avatar}
                />
                <Text style={styles.name} numberOfLines={1}>
                  {person.firstName || 'Quelqu’un'}
                </Text>
                <Button3D variant="secondary" size="small" onPress={() => unblock(person)}>
                  Débloquer
                </Button3D>
              </View>
            </React.Fragment>
          ))}
        </SettingsCard>
      )}
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
  },
  name: {
    flex: 1,
    fontFamily: fonts.bodySemiBold,
    fontSize: fontSize.md,
    color: colors.textPrimary,
  },
  empty: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
});
