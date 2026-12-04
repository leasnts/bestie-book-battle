/**
 * WrappedShare — la dernière diapo du récap (#258) : un carrousel d'affiches
 * story (9:16) à partager, et un seul bouton « Partager en story ». On ferme
 * par la croix.
 *
 * - Ma fiche : la couverture, ma note, mes chiffres, sur la couleur de la couverture
 * - Le chiffre : « Lu en 12 jours » en géant, la couverture glissée dessous
 * - La fiche de lecture : une carte cousue, ma note et quatre chiffres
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
import { Share, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Button3D from '../Button3D';
import { CoverImage } from '../ui/BookCover';
import type { BookWrapped } from '../../hooks/useBookWrapped';
import { fonts, lowki } from '../../utils/constants';
import { FALLBACK_PALETTE } from '../../utils/coverPalette';
import { nudge } from '../../utils/notice';
import { dayRange, ratingLabel } from '../../utils/wrapped';
import { StitchBorder } from '../ui/Stitch';
import CollectibleCard, { CARD } from '../cards/CollectibleCard';
import { profileCard, profileFront } from '../../utils/cards';
import { Aura, STAGES, stageAura } from './Stage';
import { StaticStars } from './RatingStars';
import BalancedText from '../ui/BalancedText';
import { CREAM, GhostWord, INK, Logo, rise } from './parts';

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
        <BalancedText style={[styles.ficheTitle, shadow]} numberOfLines={3}>
          {data.book.book_title}
        </BalancedText>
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

/** B · Le chiffre géant : « Lu en 12 jours », la couverture glissée sous le chiffre */
function BigNumberPoster({ data, rating }: { data: BookWrapped; rating: number }) {
  const tint = data.book.cover_palette?.[0] ?? FALLBACK_PALETTE[0];
  const s = data.stats!;
  const bits: string[] = [];
  if (data.unit === 'pages') bits.push(`${s.bigDay.pages} p. en un jour`);
  if (data.notes.count > 0) bits.push(`${data.notes.count} note${data.notes.count > 1 ? 's' : ''}`);
  return (
    <View style={styles.poster}>
      <LinearGradient colors={['#f8f1e6', '#e9dccb']} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[tint, 'rgba(255,255,255,0)']} locations={[0, 0.5]} style={[StyleSheet.absoluteFill, { opacity: 0.45 }]} />
      <Text style={styles.bigKicker}>Lu en</Text>
      <Text style={styles.bigNumber} numberOfLines={1} adjustsFontSizeToFit>
        {s.days}
      </Text>
      <GhostWord word={s.days > 1 ? 'jours' : 'jour'} size={90} color={INK} style={{ left: 70, top: 236 }} />
      {data.cover && (
        <View style={styles.bigCover}>
          <CoverImage uri={data.cover} style={styles.bigCoverImage} />
        </View>
      )}
      <View style={styles.bigBody}>
        <BalancedText style={styles.bigTitle} numberOfLines={2}>
          {data.book.book_title}
        </BalancedText>
        <Text style={styles.bigAuthor} numberOfLines={1}>
          {[data.book.book_author, dayRange(s.firstDay, s.lastDay)].filter(Boolean).join(' · ')}
        </Text>
        {rating > 0 && (
          <View style={styles.bigRating}>
            <StaticStars value={rating} size={22} id="pb" />
            <Text style={styles.bigRate}>{ratingLabel(rating)}</Text>
          </View>
        )}
        {bits.length > 0 && <Text style={styles.bigStats}>{bits.join('   ')}</Text>}
      </View>
      <View style={styles.logoLeft}>
        <Logo height={20} light={false} />
      </View>
    </View>
  );
}

/** C · La fiche de lecture : une carte cousue sur le chocolat, ma note et mes chiffres */
function CardPoster({ data, rating }: { data: BookWrapped; rating: number }) {
  const s = data.stats;
  const cells: [string, string, string][] = [];
  if (s) cells.push([String(s.days), 'j', dayRange(s.firstDay, s.lastDay)]);
  if (s) cells.push([String(s.bigDay.pages), data.unit === 'pages' ? '' : '%', data.unit === 'pages' ? 'pages en un jour' : 'du livre en un jour']);
  if (data.notes.count > 0) cells.push([String(data.notes.count), '', 'notes au carnet']);
  if (s) cells.push([String(s.readingDays), '', 'jours de lecture']);
  return (
    <View style={styles.poster}>
      <LinearGradient colors={[lowki.chocolate.light, '#2e1b16']} style={StyleSheet.absoluteFill} />
      <View style={styles.sheet}>
        <LinearGradient colors={['#fffaf3', '#efe4d4']} style={StyleSheet.absoluteFill} />
        <StitchBorder radius={24} inset={9} />
        <View style={styles.sheetHead}>
          {data.cover && <CoverImage uri={data.cover} style={styles.sheetCover} />}
          <View style={styles.sheetTitleBox}>
            <BalancedText style={styles.sheetTitle} numberOfLines={3}>
              {data.book.book_title}
            </BalancedText>
            {!!data.book.book_author && (
              <Text style={styles.sheetAuthor} numberOfLines={1}>
                {data.book.book_author}
              </Text>
            )}
          </View>
        </View>
        {rating > 0 && (
          <View style={styles.sheetRating}>
            <StaticStars value={rating} size={24} id="pc2" />
            <Text style={styles.sheetRate}>{ratingLabel(rating)}</Text>
          </View>
        )}
        <View style={styles.sheetGrid}>
          {cells.slice(0, 4).map(([n, u, label]) => (
            <View key={label} style={styles.sheetCell}>
              <Text style={styles.sheetNumber}>
                {n}
                {!!u && <Text style={styles.sheetUnit}>{` ${u}`}</Text>}
              </Text>
              <Text style={styles.sheetLabel} numberOfLines={2}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.logo}>
        <Logo height={20} />
      </View>
    </View>
  );
}

/** D · Mon profil : la carte à collectionner, sur le même fond que dans le récap */
function ProfilePoster({ data }: { data: BookWrapped }) {
  const stats = data.stats!;
  const key = stats.profile.key;
  const k = 0.9;
  return (
    <View style={styles.poster}>
      <LinearGradient colors={STAGES[key]} style={StyleSheet.absoluteFill} />
      <Aura tints={stageAura(key)} size={POSTER} id="posterAura" />
      <View style={styles.profileHead}>
        {data.cover && <CoverImage uri={data.cover} style={styles.profileCover} />}
        <View style={styles.profileBook}>
          <BalancedText style={styles.profileTitle} numberOfLines={2}>
            {data.book.book_title}
          </BalancedText>
          {!!data.book.book_author && (
            <Text style={styles.profileAuthor} numberOfLines={1}>
              {data.book.book_author}
            </Text>
          )}
        </View>
      </View>
      <View style={[styles.profileCard, { transform: [{ scale: k }] }]} pointerEvents="none">
        <CollectibleCard card={profileCard(key)} stats={profileFront(stats)} edition={String(stats.lastDay.getFullYear())} still />
      </View>
      <View style={styles.logo}>
        <Logo height={20} />
      </View>
    </View>
  );
}

export default function WrappedShare({ data, rating, bottom }: { data: BookWrapped; rating: number; bottom: number }) {
  const posters = [
    { key: 'fiche', label: 'Ma fiche', node: <Fiche data={data} rating={rating} />, clear: false },
    ...(data.stats ? [{ key: 'chiffre', label: 'Le chiffre', node: <BigNumberPoster data={data} rating={rating} />, clear: false }] : []),
    { key: 'carte', label: 'La fiche de lecture', node: <CardPoster data={data} rating={rating} />, clear: false },
    ...(data.stats ? [{ key: 'profil', label: 'Mon profil', node: <ProfilePoster data={data} />, clear: false }] : []),
    { key: 'clear', label: 'Sans fond', node: <Fiche data={data} rating={rating} clear />, clear: true },
  ];
  const refs = useRef<(React.ComponentRef<typeof View> | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const scrollX = useSharedValue(0);
  const lastIndex = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
    const next = Math.round(e.contentOffset.x / STEP);
    if (next !== lastIndex.value) {
      lastIndex.value = next;
      runOnJS(setIndex)(next);
    }
  });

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
    <View style={[styles.column, { paddingBottom: bottom + 12 }]}>
      <Animated.View entering={rise()} style={styles.carousel}>
        <Animated.ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={STEP}
          decelerationRate="fast"
          contentContainerStyle={styles.track}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {posters.map((p, i) => (
            <PosterSlot key={p.key} i={i} x={scrollX} shadow={!p.clear} label={p.label}>
              <View style={[styles.thumb, p.clear && styles.checker]}>
                {p.clear && <Checker />}
                <View style={styles.scaled}>
                  <View ref={(r) => { refs.current[i] = r; }} collapsable={false} style={styles.capture}>
                    {p.node}
                  </View>
                </View>
                <PosterDim i={i} x={scrollX} />
              </View>
            </PosterSlot>
          ))}
        </Animated.ScrollView>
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
const STEP = THUMB + GAP;

/** Sa distance au centre du carrousel, en affiches (0 = au centre) */
const away = (x: number, i: number) => {
  'worklet';
  return Math.min(Math.abs(x / STEP - i), 1);
};

/**
 * Une affiche du carrousel : au centre à sa taille, sur les côtés un peu plus
 * petite ; elle grandit en arrivant au centre. L'ombre sur une vue qui ne
 * rogne pas, la découpe arrondie dedans.
 */
function PosterSlot({ i, x, shadow, label, children }: { i: number; x: SharedValue<number>; shadow: boolean; label: string; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(away(x.value, i), [0, 1], [1, 0.88]) }] }));
  return (
    <Animated.View style={[styles.thumbOuter, shadow && styles.thumbShadow, style]} accessibilityLabel={label}>
      {children}
    </Animated.View>
  );
}

/** Le voile des affiches sur les côtés : hors de la capture, il n'est jamais partagé */
function PosterDim({ i, x }: { i: number; x: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(away(x.value, i), [0, 1], [0, 0.4]) }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, style]} />;
}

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

const SHADOW_ROOM = 44;

const styles = StyleSheet.create({
  column: {
    flex: 1,
    paddingTop: 96,
    justifyContent: 'space-between',
  },
  carousel: {
    // De la place autour des affiches : leur ombre n'est pas coupée
    height: POSTER.height * SCALE + SHADOW_ROOM * 2,
  },
  track: {
    paddingHorizontal: 77,
    gap: GAP,
    paddingVertical: SHADOW_ROOM,
  },
  thumbOuter: {
    width: THUMB,
    height: POSTER.height * SCALE,
    borderRadius: 16,
  },
  thumb: {
    width: THUMB,
    height: POSTER.height * SCALE,
    borderRadius: 16,
    overflow: 'hidden',
  },
  thumbShadow: {
    boxShadow: '0 16px 32px rgba(0,0,0,0.38)',
  },
  dim: {
    backgroundColor: '#1d0f0c',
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
    marginTop: -SHADOW_ROOM + 14,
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
    paddingHorizontal: 16,
    marginTop: 'auto',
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
  bigKicker: {
    position: 'absolute',
    left: 28,
    top: 52,
    fontFamily: fonts.display,
    fontSize: 24,
    color: INK,
  },
  bigNumber: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 84,
    fontFamily: fonts.displayHero,
    fontSize: 190,
    lineHeight: 200,
    letterSpacing: -8,
    color: INK,
  },
  bigCover: {
    position: 'absolute',
    right: 30,
    top: 262,
    transform: [{ rotate: '6deg' }],
    boxShadow: '0 14px 26px rgba(46,27,22,0.35)',
  },
  bigCoverImage: {
    width: 104,
    height: 156,
    borderRadius: 6,
  },
  bigBody: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: 432,
    gap: 6,
  },
  bigTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: INK,
  },
  bigAuthor: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: '#775046',
  },
  bigRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  bigRate: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: INK,
  },
  bigStats: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: INK,
    marginTop: 6,
  },
  logoLeft: {
    position: 'absolute',
    left: 28,
    bottom: 30,
  },
  sheet: {
    position: 'absolute',
    left: 26,
    right: 26,
    top: 96,
    borderRadius: 24,
    overflow: 'hidden',
    padding: 26,
    gap: 22,
    boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sheetCover: {
    width: 72,
    height: 108,
    borderRadius: 5,
  },
  sheetTitleBox: {
    flex: 1,
    gap: 4,
  },
  sheetTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    color: INK,
  },
  sheetAuthor: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: '#775046',
  },
  sheetRating: {
    gap: 6,
  },
  sheetRate: {
    fontFamily: fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: INK,
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 18,
  },
  sheetCell: {
    width: '50%',
    gap: 2,
    paddingRight: 8,
  },
  sheetNumber: {
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: -0.8,
    color: INK,
  },
  sheetUnit: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    letterSpacing: 0,
  },
  sheetLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    color: '#775046',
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
  profileBook: {
    flex: 1,
    gap: 2,
  },
  profileTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 21,
    color: CREAM,
  },
  profileAuthor: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: 'rgba(251,243,234,0.72)',
  },
  profileCard: {
    position: 'absolute',
    left: (POSTER.width - CARD.width) / 2,
    top: 116,
    transformOrigin: 'top center',
  },
});
