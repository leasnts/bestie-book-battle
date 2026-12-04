/**
 * Écran 404 : un lien profond vers une page qui n'existe pas (ou plus).
 */

import { Stack, useRouter } from 'expo-router';
import { HouseIcon } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import Button3D from '../components/Button3D';
import { colors, fonts, fontSize, spacing } from '../utils/constants';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        <Text style={styles.title}>Page introuvable</Text>
        <Button3D icon={HouseIcon} onPress={() => router.replace('/')}>
          Accueil
        </Button3D>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.bgApp,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: fontSize.xl,
    color: colors.textPrimary,
  },
});
