/**
 * ProfileCard — « Sur ce livre, t'étais la chouette » (#258).
 *
 *   ┌┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┐
 *   ┆  ▁▂▃▅█▇▅▂       ┆   le graphique du personnage, en capsules
 *   ┆  La chouette     ┆   le nom
 *   ┆  Lit quand…      ┆   qui est ce personnage (pareil pour tout le monde)
 *   ┆  TOI 73 % de…    ┆   le chiffre qui me range dedans
 *   └┄┄┄┄┄┄┄┄┄┄┄┄┄┄(◉)─┘   le tampon aquarelle, à cheval sur le bord, tombe en dernier
 *
 * `flipAt` : la carte arrive face cachée et se retourne (on la découvre, comme
 * une carte qu'on tire), puis le graphique pousse et le tampon tombe.
 *
 * Carte toujours foncée (chocolat ou rouge) : le tampon à l'encre crème se lit
 * sur la carte comme sur le fond. Taille fixe (CARD), l'affiche la réduit.
 */

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Zap } from 'lucide-react-native';
import React, { createContext, useContext, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { StitchBorder } from '../ui/Stitch';
import { fonts, lowki } from '../../utils/constants';
import { bigDayLine, type ProfileKey, type WrappedStats } from '../../utils/wrapped';
import { CREAM, Logo, slam, rise, EASE } from './parts';

export const CARD = { width: 326, height: 470 };
/** Le tampon dépasse de la carte en bas à droite */
export const STAMP = { size: 200, left: 150, top: 384 };

const STAMPS: Record<ProfileKey, number> = {
  chouette: require('../../assets/images/wrapped/stamp-chouette.png'),
  chrono: require('../../assets/images/wrapped/stamp-chrono.png'),
  machine: require('../../assets/images/wrapped/stamp-machine.png'),
  fourmi: require('../../assets/images/wrapped/stamp-fourmi.png'),
  couette: require('../../assets/images/wrapped/stamp-couette.png'),
  phenix: require('../../assets/images/wrapped/stamp-phenix.png'),
};

/** Carte rouge sur fond chocolat pour ces deux-là, carte chocolat sur fond rouge sinon */
export const RED_CARD: ProfileKey[] = ['chrono', 'fourmi'];

const HI = [lowki.butter.light, lowki.butter.dark] as const;
const LO = ['rgba(255,246,236,0.24)', 'rgba(255,246,236,0.15)'] as const;
const LABEL = 'rgba(255,246,236,0.72)';

/** Quand le graphique commence à se dessiner (après la carte, ou après qu'elle s'est retournée) */
const Start = createContext(500);

const grow = (delay: number) =>
  new Keyframe({
    0: { transform: [{ scaleY: 0 }] },
    100: { transform: [{ scaleY: 1 }], easing: EASE },
  })
    .duration(800)
    .delay(delay);

const growX = (delay: number) =>
  new Keyframe({
    0: { transform: [{ scaleX: 0 }] },
    100: { transform: [{ scaleX: 1 }], easing: EASE },
  })
    .duration(800)
    .delay(delay);

/** Une capsule en dégradé, qui pousse depuis sa base */
function Cap({
  x,
  y,
  w,
  h,
  hi,
  delay,
  sideways = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  hi: boolean;
  delay: number;
  sideways?: boolean;
  opacity?: number;
}) {
  return (
    <Animated.View
      entering={sideways ? growX(delay) : grow(delay)}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: Math.min(w, h) / 2,
        overflow: 'hidden',
        opacity,
        transformOrigin: sideways ? 'left' : 'bottom',
      }}
    >
      <LinearGradient colors={hi ? HI : LO} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function Label({ x, y, text, align = 'left', strong = false, width = 120 }: { x: number; y: number; text: string; align?: 'left' | 'right' | 'center'; strong?: boolean; width?: number }) {
  const G = useContext(Start);
  const left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
  return (
    <Animated.Text
      entering={FadeIn.duration(600).delay(G + 300).easing(EASE)}
      style={[styles.label, { left, top: y, width, textAlign: align }, strong && styles.labelStrong]}
      numberOfLines={1}
    >
      {text}
    </Animated.Text>
  );
}

/** Une couture horizontale : des points ronds, jamais des tirets */
function Dots({ x, y, w, weight, color, delay }: { x: number; y: number; w: number; weight: number; color: string; delay: number }) {
  return (
    <Animated.View entering={FadeIn.duration(600).delay(delay).easing(EASE)} style={{ position: 'absolute', left: x, top: y - weight }}>
      <Svg width={w} height={weight * 2}>
        <Line x1={weight} y1={weight} x2={w - weight} y2={weight} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeDasharray={`0 ${weight * 2.6}`} />
      </Svg>
    </Animated.View>
  );
}

/** La zone du graphique : 270 de large, sous la couture du haut */
const X0 = 28;
const W = 270;
const BASE = 150;

function Hours({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  // De 6 h à 5 h : la nuit tient d'un bloc, à droite
  const vals = [...stats.hours.slice(6), ...stats.hours.slice(0, 6)];
  const max = Math.max(...vals, 1);
  const step = W / 24;
  const bw = step * 0.64;
  return (
    <>
      <Animated.View entering={FadeIn.duration(600).delay(G).easing(EASE)} style={[styles.zone, { left: X0 + 16 * step - 4, width: 6 * step + 2, top: 4, height: BASE - 2 }]} />
      {vals.map((v, i) => {
        const h = Math.max(7, (v / max) * 100);
        return <Cap key={i} x={X0 + i * step} y={BASE - h} w={bw} h={h} hi={i >= 16} delay={G + 200 + i * 25} />;
      })}
      {[0, 6, 12, 18].map((i, k) => (
        <Label key={i} x={X0 + i * step} y={BASE + 10} text={['6 h', '12 h', '18 h', '0 h'][k]} />
      ))}
    </>
  );
}

function Sprint({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  const n = Math.min(stats.days, 14);
  const usual = stats.usualDays ? Math.min(stats.usualDays, 14) : 0;
  const step = W / 14;
  const pw = step * 0.72;
  return (
    <>
      <Label x={X0} y={0} text="ce livre" />
      {Array.from({ length: n }, (_, i) => (
        <Cap key={i} x={X0 + i * step} y={22} w={pw} h={30} hi delay={G + 200 + i * 80} />
      ))}
      <Animated.View entering={FadeIn.duration(600).delay(G + 600).easing(EASE)} style={[styles.row, { left: X0 + n * step + 4, top: 25 }]}>
        <Zap size={20} color={CREAM} fill={CREAM} />
        <Text style={styles.big}>{`${stats.days} j`}</Text>
      </Animated.View>
      {usual > 0 && (
        <>
          <Label x={X0} y={78} text="d'habitude" />
          {Array.from({ length: usual }, (_, i) => (
            <Cap key={i} x={X0 + i * step} y={100} w={pw} h={30} hi={false} delay={G + 500 + i * 30} />
          ))}
          <Label x={X0 + W} y={140} text={`${stats.usualDays} j`} align="right" />
        </>
      )}
    </>
  );
}

function Days({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  const days = stats.daily.slice(-21);
  const max = Math.max(...days.map((d) => d.pages), 1);
  const step = W / Math.max(days.length, 8);
  const bw = Math.min(20, step * 0.7);
  const line = bigDayLine(stats.unit);
  const avg = stats.read / Math.max(stats.readingDays, 1);
  const k = 120 / max;
  const tagged = days.filter((d) => d.pages >= line).length <= 4;
  return (
    <>
      {days.map((d, i) => {
        const h = Math.max(10, d.pages * k);
        const big = d.pages >= line;
        return (
          <React.Fragment key={i}>
            <Cap x={X0 + i * step} y={BASE - h} w={bw} h={h} hi={big} delay={G + 200 + i * 50} />
            {big && tagged && (
              <Label x={X0 + i * step + bw / 2} y={BASE - h - 20} text={String(d.pages)} align="center" strong width={50} />
            )}
          </React.Fragment>
        );
      })}
      <Dots x={X0} y={BASE - avg * k} w={W} weight={2.2} color={CREAM} delay={G + 900} />
      <Label x={X0} y={BASE + 10} text={`ta moyenne : ${Math.round(avg)} ${stats.unit === 'pages' ? 'pages' : '%'} par jour`} width={W} />
    </>
  );
}

function Calendar({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  const days = stats.daily.slice(-28);
  const max = Math.max(...days.map((d) => d.pages), 1);
  const sq = 30;
  const gap = (W - 7 * sq) / 6;
  return (
    <>
      {'LMMJVSD'.split('').map((l, j) => (
        <Label key={j} x={X0 + j * (sq + gap) + sq / 2} y={0} text={l} align="center" width={sq} />
      ))}
      {days.map((d, k) => {
        // Le premier jour tombe à sa place dans la semaine
        const offset = (days[0].day.getDay() + 6) % 7;
        const slot = k + offset;
        const r = Math.floor(slot / 7);
        const c = slot % 7;
        if (r > 4) return null;
        return (
          <Animated.View
            key={k}
            entering={FadeIn.duration(600).delay(G + 200 + k * 40).easing(EASE)}
            style={[styles.square, { left: X0 + c * (sq + gap), top: 22 + r * (sq + 8), opacity: d.pages > 0 ? 0.55 + 0.45 * (d.pages / max) : 1 }]}
          >
            <LinearGradient colors={d.pages > 0 ? HI : LO} style={StyleSheet.absoluteFill} />
          </Animated.View>
        );
      })}
    </>
  );
}

function Weekdays({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  const max = Math.max(...stats.weekdays, 1);
  const bw = 30;
  const gap = (W - 7 * bw) / 6;
  return (
    <>
      {stats.weekdays.map((v, i) => {
        const h = Math.max(12, (v / max) * 120);
        return <Cap key={i} x={X0 + i * (bw + gap)} y={BASE - h} w={bw} h={h} hi={i >= 5} delay={G + 200 + i * 60} />;
      })}
      {'LMMJVSD'.split('').map((l, i) => (
        <Label key={i} x={X0 + i * (bw + gap) + bw / 2} y={BASE + 10} text={l} align="center" strong={i >= 5} width={bw} />
      ))}
    </>
  );
}

function Comeback({ stats }: { stats: WrappedStats }) {
  const G = useContext(Start);
  // Les jours d'avant la pause (les derniers), la pause cousue, puis la reprise
  const daily = stats.daily;
  let pauseStart = 0;
  let pauseEnd = 0;
  let last = 0;
  daily.forEach((d, i) => {
    if (d.pages <= 0) return;
    if (i - last - 1 === stats.longestPause && stats.longestPause > 0 && pauseEnd === 0) {
      pauseStart = last + 1;
      pauseEnd = i;
    }
    last = i;
  });
  const before = daily.slice(0, pauseStart).filter((d) => d.pages > 0).slice(-5);
  const after = daily.slice(pauseEnd).slice(0, 5);
  const max = Math.max(...[...before, ...after].map((d) => d.pages), 1);
  const k = 120 / max;
  const weeks = Math.round(stats.longestPause / 7);
  const gapX = X0 + before.length * 18 + 4;
  const gapW = 78;
  const startAfter = gapX + gapW + 12;
  return (
    <>
      {before.map((d, i) => {
        const h = Math.max(10, d.pages * k);
        return <Cap key={`b${i}`} x={X0 + i * 18} y={BASE - h} w={12} h={h} hi={false} delay={G + 200 + i * 50} />;
      })}
      <Dots x={gapX} y={BASE - 6} w={gapW} weight={5} color={LABEL} delay={G + 500} />
      <Label x={gapX + gapW / 2} y={BASE - 34} text={weeks >= 2 ? `${weeks} sem.` : `${stats.longestPause} j`} align="center" width={gapW} />
      {after.map((d, i) => {
        const h = Math.max(10, d.pages * k);
        return <Cap key={`a${i}`} x={startAfter + i * 20} y={BASE - h} w={14} h={h} hi delay={G + 900 + i * 120} />;
      })}
      <Label x={X0} y={BASE + 10} text="avant" />
      <Label x={X0 + W} y={BASE + 10} text={`${stats.afterPause} j pour finir`} align="right" />
    </>
  );
}

const GRAPHS: Record<ProfileKey, (p: { stats: WrappedStats }) => React.ReactElement> = {
  chouette: Hours,
  chrono: Sprint,
  machine: Days,
  fourmi: Calendar,
  couette: Weekdays,
  phenix: Comeback,
};

/** Le dos de la carte : chocolat cousu, le logo au milieu */
function CardBack() {
  return (
    <View style={[styles.card, styles.back]}>
      <LinearGradient colors={[lowki.chocolate.light, '#1f120e']} style={StyleSheet.absoluteFill} />
      <StitchBorder radius={28} inset={10} color="rgba(255,246,236,0.55)" />
      <StitchBorder radius={20} inset={22} color="rgba(255,246,236,0.3)" />
      <Logo height={44} />
    </View>
  );
}

export default function ProfileCard({
  stats,
  stampDelay,
  flipAt,
  still = false,
}: {
  stats: WrappedStats;
  /** Pas d'arrivée par le bas : la carte sort de sa pochette (CardPack) */
  still?: boolean;
  /** Quand le tampon tombe ; par défaut, une fois la carte remplie */
  stampDelay?: number;
  /** La carte arrive face cachée et se retourne à ce moment (ms) */
  flipAt?: number;
}) {
  const { key, name, about, line } = stats.profile;
  const Graph = GRAPHS[key];
  const red = RED_CARD.includes(key);
  const reduced = useReducedMotion();
  const flips = flipAt !== undefined && !reduced;
  const FLIP = 750;
  const g = flips ? flipAt + FLIP - 150 : 500;
  const turn = useSharedValue(flips ? 0 : 1);
  useEffect(() => {
    if (!flips) return;
    turn.value = withDelay(flipAt, withTiming(1, { duration: FLIP, easing: Easing.bezier(0.65, 0, 0.35, 1) }));
  }, [flips, flipAt, turn]);
  // Un peu soulevée au milieu du geste, comme une carte qu'on retourne
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180}deg` }, { scale: interpolate(turn.value, [0, 0.5, 1], [1, 1.08, 1]) }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180 - 180}deg` }, { scale: interpolate(turn.value, [0, 0.5, 1], [1, 1.08, 1]) }],
  }));

  return (
    <Start.Provider value={g}>
      <View style={styles.place}>
        <Animated.View entering={still ? undefined : rise(0, 800)}>
          <Animated.View style={[styles.card, styles.face, frontStyle]}>
            <LinearGradient
              colors={red ? [lowki.red.light, '#6f1c2c'] : [lowki.chocolate.light, '#1f120e']}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient colors={['rgba(40,14,16,0)', 'rgba(40,14,16,0.4)']} style={StyleSheet.absoluteFill} />
            <StitchBorder radius={28} inset={10} color="rgba(255,246,236,0.55)" />
            <View style={styles.graph}>
              <Graph stats={stats} />
            </View>
            <View style={styles.words}>
              <Animated.Text entering={FadeIn.duration(500).delay(g + 900).easing(EASE)} style={styles.name} numberOfLines={1}>
                {name}
              </Animated.Text>
              <Animated.Text entering={rise(g + 1200)} style={styles.about}>
                {about}
              </Animated.Text>
              <Animated.View entering={rise(g + 1600)} style={styles.mine}>
                <Text style={styles.mineLabel}>TOI</Text>
                <Text style={styles.line}>{line}</Text>
              </Animated.View>
            </View>
          </Animated.View>
          {flips && (
            <Animated.View style={[styles.backPlace, styles.face, backStyle]} pointerEvents="none">
              <CardBack />
            </Animated.View>
          )}
        </Animated.View>
        <View style={styles.stamp} pointerEvents="none">
          <Animated.View entering={slam(stampDelay ?? g + 2200)}>
            <Image source={STAMPS[key]} style={styles.stampImage} contentFit="contain" accessibilityLabel={`Tampon : ${name}`} />
          </Animated.View>
        </View>
      </View>
    </Start.Provider>
  );
}

const styles = StyleSheet.create({
  place: {
    width: CARD.width,
    height: STAMP.top + STAMP.size,
  },
  card: {
    width: CARD.width,
    height: CARD.height,
    borderRadius: 28,
    overflow: 'hidden',
    boxShadow: '0 24px 50px rgba(0,0,0,0.4)',
  },
  face: {
    backfaceVisibility: 'hidden',
  },
  back: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlace: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  graph: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 40,
    height: 180,
  },
  words: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: 226,
    gap: 10,
  },
  about: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: 'rgba(255,246,236,0.82)',
  },
  mine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 4,
    paddingRight: 70,
  },
  mineLabel: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: lowki.butter.light,
    marginTop: 3,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1,
    color: CREAM,
  },
  line: {
    flex: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 21,
    color: CREAM,
  },
  stamp: {
    position: 'absolute',
    left: STAMP.left,
    top: STAMP.top,
    width: STAMP.size,
    height: STAMP.size,
    transform: [{ rotate: '-11deg' }],
  },
  stampImage: {
    width: STAMP.size,
    height: STAMP.size,
  },
  label: {
    position: 'absolute',
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: LABEL,
  },
  labelStrong: {
    fontFamily: fonts.bodyBold,
    color: CREAM,
  },
  zone: {
    position: 'absolute',
    borderRadius: 14,
    backgroundColor: 'rgba(255,246,236,0.1)',
  },
  row: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  big: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: CREAM,
  },
  square: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 9,
    overflow: 'hidden',
  },
});
