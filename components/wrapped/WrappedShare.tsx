/**
 * WrappedShare — la dernière diapo du récap (#258) : un carrousel d'affiches
 * story (9:16) à partager, et un seul bouton « Partager en story ». On ferme
 * par la croix.
 *
 * - Ma fiche : la couverture, ma note, mes chiffres, sur la couleur de la couverture
 * - Mon profil : la carte du personnage et son tampon
 * - Sans fond : les mêmes infos sur du transparent, pour les poser sur sa
 *   propre photo dans Instagram
 *
 * La couleur de la couverture n'existe QUE sur ces affiches (Lea, 2026-12-02).
 * Chaque affiche est dessinée à 360 × 640 et capturée à 1080 × 1920.
 */

import { LinearGradient } from 'expo-linear-gradient';
import { Share as ShareIcon } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Button3D from '../Button3D';
import { CoverImage } from '../ui/BookCover';
import type { BookWrapped } from '../../hooks/useBookWrapped';
import { fonts, lowki } from '../../utils/constants';
import { FALLBACK_PALETTE } from '../../utils/coverPalette';
import { nudge } from '../../utils/notice';
import { ratingLabel } from '../../utils/wrapped';
import ProfileCard, { CARD, RED_CARD } from './ProfileCard';
import { StaticStars } from './RatingStars';
import { CREAM, Logo } from './parts';

const POSTER = { width: 360, height: 640 };
const THUMB = 236;
const SCALE = THUMB / POSTER.width;
const GAP = 14;

/** « 12 jours · 528 pages · 23 notes » */
function statsLine(data: BookWrapped) {
  const bits: string[] = [];
  if (data.stats) bits.push(`${data.stats.days} jour${data.stats.days > 1 ? 's' : ''}`);
  if (data.unit === 'pages') bits.push(`${data.total} pages`);
  if (data.notes.count > 0) bits.push(`${data.notes.count} note${data.notes.count > 1 ? 's' : ''}`);
  return bits.join(' · ');
}

function Fiche({ data, rating, clear = false }: { data: BookWrapped; rating: number; clear?: boolean }) {
  const tint = data.book.cover_palette?.[0] ?? FALLBACK_PALETTE[0];
  const shadow = clear ? styles.shadow : null;
  return (
    <View style={styles.poster}>
      {!clear && (
        <>
          <LinearGradient colors={[tint, lowki.chocolate.dark]} locations={[0, 0.85]} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(166,47,67,0)', 'rgba(166,47,67,0.35)']} style={StyleSheet.absoluteFill} />
        </>
      )}
      <View style={styles.ficheBody}>
        {data.cover && (
          <View style={styles.ficheCover}>
            <CoverImage uri={data.cover} style={styles.ficheCoverImage} />
          </View>
        )}
        <Text style={[styles.ficheTitle, shadow]} numberOfLines={3}>
          {data.book.book_title}
        </Text>
        {!!data.book.book_author && (
          <Text style={[styles.ficheAuthor, shadow]} numberOfLines={1}>
            {data.book.book_author}
          </Text>
        )}
        {rating > 0 && (
          <View style={styles.ficheRating}>
            <StaticStars value={rating} size={26} id={clear ? 'pc' : 'pf'} light />
            <Text style={[styles.ficheRate, shadow]}>{ratingLabel(rating)}</Text>
          </View>
        )}
        <Text style={[styles.ficheStats, shadow]}>{statsLine(data)}</Text>
      </View>
      <View style={styles.logo}>
        <Logo height={20} />
      </View>
    </View>
  );
}

function ProfilePoster({ data }: { data: BookWrapped }) {
  const tint = data.book.cover_palette?.[0] ?? FALLBACK_PALETTE[0];
  const red = data.stats && RED_CARD.includes(data.stats.profile.key);
  const k = 0.86;
  return (
    <View style={styles.poster}>
      <LinearGradient colors={red ? [lowki.chocolate.light, '#2e1b16'] : [lowki.red.light, lowki.red.dark]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[tint, 'rgba(0,0,0,0)']} locations={[0, 0.55]} style={[StyleSheet.absoluteFill, { opacity: 0.55 }]} />
      <View style={styles.profileHead}>
        {data.cover && <CoverImage uri={data.cover} style={styles.profileCover} />}
        <Text style={styles.profileOver}>Sur ce livre, j’étais</Text>
      </View>
      <View style={[styles.profileCard, { transform: [{ scale: k }] }]}>
        {data.stats && <ProfileCard stats={data.stats} stampDelay={0} />}
      </View>
      <View style={styles.logo}>
        <Logo height={20} />
      </View>
    </View>
  );
}

export default function WrappedShare({ data, rating }: { data: BookWrapped; rating: number }) {
  const posters = [
    { key: 'fiche', label: 'Ma fiche', node: <Fiche data={data} rating={rating} />, clear: false },
    ...(data.stats ? [{ key: 'profil', label: 'Mon profil', node: <ProfilePoster data={data} />, clear: false }] : []),
    { key: 'clear', label: 'Sans fond', node: <Fiche data={data} rating={rating} clear />, clear: true },
  ];
  const refs = useRef<(React.ComponentRef<typeof View> | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    const target = refs.current[index];
    if (!target || busy) return;
    setBusy(true);
    try {
      // Module natif : absent tant que l'app n'a pas été recompilée
      const { captureRef } = require('react-native-view-shot');
      const uri = await captureRef(target, { format: 'png', width: 1080, height: 1920, result: 'tmpfile' });
      await Share.share({ url: uri });
    } catch {
      nudge('Partage pas encore dispo', 'Il arrive avec la prochaine version de l’app');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeInDown} style={styles.carousel}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={THUMB + GAP}
          decelerationRate="fast"
          contentContainerStyle={styles.track}
          onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (THUMB + GAP)))}
          scrollEventThrottle={32}
        >
          {posters.map((p, i) => (
            <View key={p.key} style={[styles.thumb, p.clear ? styles.checker : styles.thumbShadow]} accessibilityLabel={p.label}>
              {p.clear && <Checker />}
              <View style={styles.scaled}>
                <View ref={(r) => { refs.current[i] = r; }} collapsable={false} style={styles.capture}>
                  {p.node}
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      </Animated.View>
      <View style={styles.dots} pointerEvents="none">
        {posters.map((p, i) => (
          <View key={p.key} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      <View style={styles.actions}>
        <Button3D variant="secondary" onPress={share} loading={busy} iconComponent={<ShareIcon size={20} color={colorsInk} />}>
          Partager en story
        </Button3D>
      </View>
    </View>
  );
}

const colorsInk = '#482b24';

/** Le damier d'un fond transparent, pour voir qu'il n'y a rien derrière */
function Checker() {
  const size = 18;
  const cols = Math.ceil(THUMB / size);
  const rows = Math.ceil((POSTER.height * SCALE) / size);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: rows * cols }, (_, k) => {
        const r = Math.floor(k / cols);
        const c = k % cols;
        if ((r + c) % 2) return null;
        return <View key={k} style={{ position: 'absolute', left: c * size, top: r * size, width: size, height: size, backgroundColor: 'rgba(255,250,243,0.1)' }} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 140,
    height: POSTER.height * SCALE + 40,
  },
  track: {
    paddingHorizontal: 77,
    gap: GAP,
    paddingTop: 10,
  },
  thumb: {
    width: THUMB,
    height: POSTER.height * SCALE,
    borderRadius: 16,
    overflow: 'hidden',
  },
  thumbShadow: {
    boxShadow: '0 18px 40px rgba(0,0,0,0.4)',
  },
  checker: {
    backgroundColor: 'rgba(255,250,243,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,250,243,0.25)',
  },
  scaled: {
    width: POSTER.width,
    height: POSTER.height,
    transform: [{ scale: SCALE }],
    transformOrigin: 'top left',
  },
  capture: {
    width: POSTER.width,
    height: POSTER.height,
  },
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 140 + POSTER.height * SCALE + 50,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,246,236,0.35)',
  },
  dotOn: {
    width: 22,
    backgroundColor: CREAM,
  },
  actions: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 40,
  },
  poster: {
    width: POSTER.width,
    height: POSTER.height,
    overflow: 'hidden',
  },
  shadow: {
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  ficheBody: {
    position: 'absolute',
    left: 32,
    right: 32,
    top: 70,
    alignItems: 'center',
    gap: 12,
  },
  ficheCover: {
    boxShadow: '0 18px 36px rgba(0,0,0,0.4)',
    transform: [{ rotate: '-3deg' }],
    marginBottom: 14,
  },
  ficheCoverImage: {
    width: 160,
    height: 240,
    borderRadius: 8,
  },
  ficheTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 31,
    textAlign: 'center',
    color: CREAM,
  },
  ficheAuthor: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: CREAM,
    opacity: 0.85,
  },
  ficheRating: {
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  ficheRate: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: CREAM,
  },
  ficheStats: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    color: CREAM,
    opacity: 0.9,
  },
  logo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 34,
    alignItems: 'center',
  },
  profileHead: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileCover: {
    width: 34,
    height: 51,
    borderRadius: 4,
  },
  profileOver: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: CREAM,
  },
  profileCard: {
    position: 'absolute',
    left: (POSTER.width - CARD.width) / 2,
    top: 92,
    transformOrigin: 'top center',
  },
});
