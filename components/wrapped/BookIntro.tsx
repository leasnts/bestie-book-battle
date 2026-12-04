/**
 * L'ouverture du récap (#258) : le livre ouvert, les pages filent de plus en
 * plus vite, il se referme d'un coup sur sa couverture ; ma page monte jusqu'à
 * la dernière, puis le tampon « Terminé » tombe dans les confettis (Lea,
 * 2026-12-03). Rien ne rebondit : ça accélère, ça claque, ça se pose.
 *
 * Tout tourne sur quelques valeurs animées (pages, fermeture, montée) ; les
 * pages sont des feuilles qui pivotent autour de la reliure (rotateY).
 * « Réduire les animations » : on arrive directement sur la fin.
 */

import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { CoverImage } from "../ui/BookCover";
import { InkStamp } from "../ui/Stamp";
import type { BookWrapped } from "../../hooks/useBookWrapped";
import { fonts, lowki } from "../../utils/constants";
import { buzz, feel } from "../../utils/feel";
import Confetti from "./Confetti";
import { CREAM, EASE, GhostWord, slam } from "./parts";
import * as Haptics from "expo-haptics";

/** Une page du livre ouvert, au format d'une couverture */
const W = 144;
const H = 216;
/** Les feuilles qui filent */
const PAGES = 12;

/** Le tempo, en ms */
const T = {
  flip: 500,
  flipFor: 1700,
  shut: 2260,
  shutFor: 300,
  climb: 3000,
  climbFor: 1700,
  stamp: 4850,
};

/** Toute la durée de la diapo : le tampon, les confettis, un temps pour le regarder */
export const INTRO_DURATION = T.stamp + 2400;

const PAPER = ["#fffaf3", "#eadccd"] as const;
/** Une couverture sans image : chocolat, le titre dessus */
const BOARD = [lowki.chocolate.light, lowki.chocolate.dark] as const;

/** Des lignes de texte sur la feuille : on lit « page », pas « carte » */
function Lines() {
  return (
    <View style={styles.lines}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={[styles.line, i % 4 === 3 && { width: "55%" }]} />
      ))}
    </View>
  );
}

function Paper() {
  return (
    <>
      <LinearGradient colors={PAPER} style={StyleSheet.absoluteFill} />
      <Lines />
    </>
  );
}

/** L'angle d'une feuille, 0 (à droite, à plat) → -180 (tournée à gauche) */
type Angle = (flip: number, shut: number) => number;

/** Une feuille qui pivote sur la reliure, papier des deux côtés */
function Leaf({
  angle,
  z,
  flip,
  shut,
  children,
}: {
  angle: Angle;
  z: (a: number) => number;
  flip: SharedValue<number>;
  shut: SharedValue<number>;
  children: (front: SharedValue<number>) => React.ReactNode;
}) {
  const front = useSharedValue(1);
  const style = useAnimatedStyle(() => {
    const a = angle(flip.value, shut.value);
    front.value = a > -90 ? 1 : 0;
    return {
      zIndex: z(a),
      transform: [{ perspective: 900 }, { rotateY: `${a}deg` }],
    };
  });
  // Plus sombre quand elle est de chant
  const shade = useAnimatedStyle(() => {
    const a = angle(flip.value, shut.value);
    return { opacity: Math.sin((-a * Math.PI) / 180) * 0.35 };
  });
  return (
    <Animated.View style={[styles.leaf, style]}>
      {children(front)}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.shade, shade]}
        pointerEvents="none"
      />
    </Animated.View>
  );
}

/** Les bandes d'une feuille souple : plus il y en a, plus la courbe est douce */
const SEGS = 6;
const SEG = W / SEGS;

/**
 * Une page souple : découpée en bandes verticales qui pivotent chacune un peu
 * plus que la précédente, la page se courbe en tournant au lieu de rester
 * raide. Toutes les bandes gardent leur origine sur la reliure, pour
 * partager la même perspective.
 */
function CurlLeaf({
  i,
  flip,
  shut,
}: {
  i: number;
  flip: SharedValue<number>;
  shut: SharedValue<number>;
}) {
  const holder = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, flip.value - i));
    const a = -180 * p * (1 - shut.value);
    return { zIndex: a > -90 ? PAGES - i : 2 + i };
  });
  return (
    <Animated.View style={[styles.curl, holder]} pointerEvents="none">
      {Array.from({ length: SEGS }, (_, k) => (
        <CurlSeg key={k} k={k} i={i} flip={flip} shut={shut} />
      ))}
      <CastShadow below={i} flip={flip} />
    </Animated.View>
  );
}

/** L'ombre de la page qui se soulève, sur celle d'en dessous (encore à plat) */
function CastShadow({
  below,
  flip,
}: {
  below: number;
  flip: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const p = flip.value - (below - 1);
    return { opacity: p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0 };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents="none"
    >
      <LinearGradient
        colors={[
          "rgba(46,27,22,0.32)",
          "rgba(46,27,22,0.08)",
          "rgba(46,27,22,0)",
        ]}
        locations={[0, 0.35, 0.7]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

function CurlSeg({
  k,
  i,
  flip,
  shut,
}: {
  k: number;
  i: number;
  flip: SharedValue<number>;
  shut: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, flip.value - i));
    const a = -180 * p * (1 - shut.value);
    // Le bord libre traîne derrière la reliure, surtout à mi-course
    const bend = 11 * Math.sin(p * Math.PI) * (1 - shut.value);
    const t: object[] = [{ perspective: 900 }, { rotateY: `${a}deg` }];
    for (let j = 1; j <= k; j++) {
      t.push(
        { translateX: SEG * j },
        { rotateY: `${bend}deg` },
        { translateX: -SEG * j },
      );
    }
    return { transform: t as never };
  });
  // Une ombre égale sur toute la page : pas de bandes
  const shade = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, flip.value - i));
    const a = -180 * p * (1 - shut.value);
    return { opacity: Math.abs(Math.sin((a * Math.PI) / 180)) * 0.28 };
  });
  // Le creux de la courbe, continu d'une bande à l'autre
  const curve = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, flip.value - i));
    return { opacity: Math.sin(p * Math.PI) * (1 - shut.value) };
  });
  return (
    <Animated.View
      style={[
        styles.seg,
        { left: SEG * k, transformOrigin: [-SEG * k, H / 2, 0] },
        style,
      ]}
    >
      <View
        style={{
          position: "absolute",
          left: -SEG * k,
          top: 0,
          width: W,
          height: H,
        }}
      >
        <Paper />
        <Animated.View style={[StyleSheet.absoluteFill, curve]}>
          <LinearGradient
            colors={[
              "rgba(46,27,22,0)",
              "rgba(46,27,22,0.22)",
              "rgba(255,255,255,0.18)",
              "rgba(46,27,22,0.1)",
            ]}
            locations={[0, 0.45, 0.8, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
    </Animated.View>
  );
}

/** Les couvertures Apple : la plus grande taille, pour rester nette agrandie */
const sharp = (uri: string | null) =>
  uri ? uri.replace(/\/\d+x\d+bb\./, "/1200x1200bb.") : null;

/** La couverture : dehors l'image, dedans le papier */
function Board({
  cover,
  title,
  front,
}: {
  cover: string | null;
  title: string;
  front: SharedValue<number>;
}) {
  const outside = useAnimatedStyle(() => ({ opacity: front.value }));
  return (
    <>
      <Paper />
      <Animated.View style={[StyleSheet.absoluteFill, outside]}>
        {cover ? (
          <CoverImage uri={cover} style={styles.coverImage} />
        ) : (
          <View style={styles.plain}>
            <LinearGradient colors={BOARD} style={StyleSheet.absoluteFill} />
            <Text style={styles.plainTitle} numberOfLines={4}>
              {title}
            </Text>
          </View>
        )}
        <Hinge />
      </Animated.View>
    </>
  );
}

/** Le pli de la reliure sur la couverture : un creux sombre, un reflet */
function Hinge() {
  return (
    <LinearGradient
      colors={[
        "rgba(0,0,0,0.05)",
        "rgba(0,0,0,0.22)",
        "rgba(255,255,255,0.22)",
        "rgba(255,255,255,0)",
        "rgba(0,0,0,0.12)",
        "rgba(255,255,255,0.14)",
        "rgba(255,255,255,0)",
      ]}
      locations={[0, 0.25, 0.4, 0.55, 0.75, 0.88, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={styles.hinge}
      pointerEvents="none"
    />
  );
}

/** Une perspective commune : toutes les faces la prennent au centre du livre */
const EYE = 900;

/**
 * Le livre fermé, en volume : la couverture et la tranche des pages, qui
 * tournent ensemble autour du centre du livre. RN n'empile pas la 3D des
 * enfants ; chaque face a donc son propre point d'origine, placé au centre
 * du livre, pour partager la même perspective.
 */
function Solid({
  data,
  ry,
  depth,
  shown,
}: {
  data: BookWrapped;
  ry: SharedValue<number>;
  depth: number;
  shown: { value: number };
}) {
  const D = depth;
  const visible = useAnimatedStyle(() => ({ opacity: shown.value }));
  const cover = useAnimatedStyle(() => ({
    transform: [{ perspective: EYE }, { rotateY: `${ry.value}deg` }],
  }));
  const edge = useAnimatedStyle(() => ({
    transform: [
      { perspective: EYE },
      { rotateY: `${ry.value}deg` },
      { translateX: W / 2 },
      { rotateY: "90deg" },
    ],
  }));
  // La lumière glisse sur la couverture quand elle tourne
  const sheen = useAnimatedStyle(() => ({
    opacity: interpolate(ry.value, [-34, -20, 0], [0.08, 0.3, 0], "clamp"),
  }));
  return (
    <Animated.View style={[styles.solid, visible]} pointerEvents="none">
      <Animated.View
        style={[styles.edge, { width: D, left: (W - D) / 2 }, edge]}
      >
        <LinearGradient
          colors={["#fffaf3", "#e6d6c3"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.edgeLines}>
          {Array.from({ length: Math.round(D / 3) }, (_, i) => (
            <View key={i} style={styles.edgeLine} />
          ))}
        </View>
      </Animated.View>
      <Animated.View
        style={[
          styles.face,
          { transformOrigin: [W / 2, H / 2, -D / 2] },
          cover,
        ]}
      >
        <View style={styles.faceClip}>
          {data.cover ? (
            <CoverImage uri={data.cover} style={styles.coverImage} />
          ) : (
            <View style={styles.plain}>
              <LinearGradient colors={BOARD} style={StyleSheet.absoluteFill} />
              <Text style={styles.plainTitle} numberOfLines={4}>
                {data.book.book_title}
              </Text>
            </View>
          )}
          <Hinge />
          <Animated.View style={[StyleSheet.absoluteFill, sheen]}>
            <LinearGradient
              colors={[
                "rgba(255,255,255,0)",
                "rgba(255,255,255,0.9)",
                "rgba(255,255,255,0)",
              ]}
              locations={[0.2, 0.45, 0.7]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** Ma page qui monte, et le fil des pages qui se remplit dessous */
function Climb({
  total,
  unit,
  climb,
}: {
  total: number;
  unit: "pages" | "%";
  climb: SharedValue<number>;
}) {
  const [n, setN] = useState(0);
  useAnimatedReaction(
    () => Math.round(climb.value * total),
    (v, prev) => {
      if (v === prev) return;
      runOnJS(setN)(v);
      // Un petit tic tous les dixièmes du livre
      if (
        prev !== null &&
        Math.floor((v / total) * 10) !== Math.floor((prev / total) * 10)
      )
        runOnJS(buzz)();
    },
  );
  const shown = useAnimatedStyle(() => ({
    opacity: interpolate(climb.value, [0, 0.04], [0, 1], "clamp"),
  }));
  const filled = useAnimatedStyle(() => ({ width: `${climb.value * 100}%` }));
  const pearl = useAnimatedStyle(() => ({ left: `${climb.value * 100}%` }));
  const size = 96;
  return (
    <Animated.View style={[styles.climb, shown]}>
      <View style={styles.figure}>
        {unit === "pages" && (
          <GhostWord
            word="p."
            size={size * 0.5}
            color={CREAM}
            style={{ left: -size * 0.42, top: size * 0.22 }}
          />
        )}
        <Text
          style={[
            styles.figureText,
            { fontSize: size, lineHeight: size * 1.08 },
          ]}
        >
          {n}
          {unit === "%" && (
            <Text style={{ fontFamily: fonts.accent, fontSize: size * 0.6 }}>
              %
            </Text>
          )}
        </Text>
      </View>
      {unit === "pages" && <Text style={styles.of}>sur {total}</Text>}
      <View style={styles.thread}>
        <Dots color="rgba(255,246,236,0.32)" />
        <Animated.View style={[styles.threadFill, filled]}>
          <Dots color={CREAM} />
        </Animated.View>
        <Animated.View style={[styles.pearl, pearl]}>
          <LinearGradient
            colors={[lowki.butter.light, lowki.butter.dark]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const THREAD = 232;
function Dots({ color }: { color: string }) {
  return (
    <View style={[styles.dots, { width: THREAD }]}>
      {Array.from({ length: 30 }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

export default function BookIntro({ data }: { data: BookWrapped }) {
  const reduced = useReducedMotion();
  const cover = sharp(data.cover);
  const flip = useSharedValue(reduced ? PAGES : 0);
  const shut = useSharedValue(reduced ? 1 : 0);
  const climb = useSharedValue(reduced ? 1 : 0);
  /** Le livre fermé qui pivote : 0 de face, négatif = la tranche des pages se montre */
  const ry = useSharedValue(reduced ? -22 : 0);
  // Un livre épais pour un gros livre
  const depth =
    data.unit === "pages"
      ? Math.min(30, Math.max(12, Math.round(data.total / 18)))
      : 18;
  const [stamped, setStamped] = useState(reduced);

  useEffect(() => {
    if (reduced) return;
    // Les pages filent de plus en plus vite, puis le livre claque
    flip.value = withDelay(
      T.flip,
      withTiming(PAGES, {
        duration: T.flipFor,
        easing: Easing.in(Easing.quad),
      }),
    );
    shut.value = withDelay(
      T.shut,
      withTiming(1, { duration: T.shutFor, easing: Easing.in(Easing.cubic) }),
    );
    // Fermé, il se tourne pour montrer son épaisseur, puis respire lentement
    ry.value = withDelay(
      T.shut + T.shutFor,
      withSequence(
        withTiming(-34, { duration: 1100, easing: Easing.out(Easing.cubic) }),
        withRepeat(
          withTiming(-20, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
          -1,
          true,
        ),
      ),
    );
    climb.value = withDelay(
      T.climb,
      withTiming(1, {
        duration: T.climbFor,
        easing: Easing.inOut(Easing.cubic),
      }),
    );
    const timers = [
      setTimeout(() => feel("fermer"), T.shut + T.shutFor - 40),
      setTimeout(() => {
        setStamped(true);
        feel("fini");
      }, T.stamp),
    ];
    return () => timers.forEach(clearTimeout);
  }, [reduced, flip, shut, climb, ry]);

  // Un frôlement par feuille tournée
  useAnimatedReaction(
    () => Math.floor(flip.value),
    (v, prev) => {
      if (prev !== null && v !== prev && v < PAGES)
        runOnJS(buzz)(Haptics.ImpactFeedbackStyle.Light);
    },
  );

  // Ouvert, la reliure est au centre et le livre est posé, vu d'un peu au-dessus ;
  // fermé, il se redresse, se centre et monte un peu
  const book = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1000 },
      { rotateX: `${interpolate(shut.value, [0, 1], [22, 0])}deg` },
      { translateX: (-W / 2) * shut.value },
      { translateY: interpolate(climb.value, [0, 0.25], [40, 0], "clamp") },
      // Très gros au début, il recule à mesure que les pages filent
      {
        scale:
          interpolate(flip.value, [0, PAGES], [1.75, 1], "clamp") *
          interpolate(shut.value, [0, 1], [1, 1.12]),
      },
    ],
  }));

  // À la fermeture, le livre à plat laisse la place au livre en volume
  const closed = useDerivedValue(() => (shut.value >= 0.999 ? 1 : 0));
  const open = useAnimatedStyle(() => ({ opacity: 1 - closed.value }));

  return (
    <View style={styles.fill}>
      <View style={styles.center}>
        <Animated.View style={[styles.book, book]}>
          <Animated.View style={[StyleSheet.absoluteFill, open]}>
            {/* La dernière page, à droite, et sous tout le reste */}
            <View style={[styles.leaf, styles.under]}>
              <Paper />
            </View>
            {/* Les feuilles : d'abord tournées, puis rabattues avec la couverture */}
            {Array.from({ length: PAGES }, (_, i) => (
              <CurlLeaf key={i} i={i} flip={flip} shut={shut} />
            ))}
            {/* La couverture : ouverte à gauche, elle se rabat sur tout */}
            <Leaf
              flip={flip}
              shut={shut}
              angle={(_, s) => {
                "worklet";
                return -180 * (1 - s);
              }}
              z={(a) => {
                "worklet";
                return a > -90 ? 1000 : 1;
              }}
            >
              {(front) => (
                <Board
                  cover={data.cover}
                  title={data.book.book_title}
                  front={front}
                />
              )}
            </Leaf>
          </Animated.View>
          <Solid
            data={{ ...data, cover }}
            ry={ry}
            depth={depth}
            shown={closed}
          />
          {stamped && (
            <InkStamp
              label="Terminé"
              delay={0}
              entering={slam(0)}
              angle={-12}
              big
              color={CREAM}
              style={styles.stamp}
            />
          )}
        </Animated.View>
        <Climb total={data.total} unit={data.unit} climb={climb} />
      </View>
      {stamped && <Confetti x={196} y={330} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 44,
  },
  book: {
    width: W * 2,
    height: H,
  },
  // Toutes les feuilles vivent à droite de la reliure et pivotent sur elle
  leaf: {
    position: "absolute",
    left: W,
    top: 0,
    width: W,
    height: H,
    borderRadius: 4,
    overflow: "hidden",
    transformOrigin: "left center",
    backfaceVisibility: "visible",
  },
  solid: {
    position: "absolute",
    left: W,
    top: 0,
    width: W,
    height: H,
  },
  face: {
    position: "absolute",
    left: 0,
    top: 0,
    width: W,
    height: H,
    borderRadius: 4,
    boxShadow: "0 22px 36px rgba(0,0,0,0.38)",
  },
  faceClip: {
    flex: 1,
    borderRadius: 4,
    overflow: "hidden",
  },
  edge: {
    position: "absolute",
    top: 3,
    height: H - 6,
    overflow: "hidden",
  },
  edgeLines: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-evenly",
  },
  edgeLine: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(72,43,36,0.16)",
  },
  hinge: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: "9%",
  },
  under: {
    zIndex: 0,
    boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
  },
  curl: {
    position: "absolute",
    left: W,
    top: 0,
    width: W,
    height: H,
  },
  seg: {
    position: "absolute",
    top: 0,
    width: SEG + 0.5,
    height: H,
    overflow: "hidden",
    backfaceVisibility: "visible",
  },
  shade: {
    backgroundColor: "#2e1b16",
  },
  lines: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 22,
    gap: 9,
  },
  line: {
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(72,43,36,0.14)",
  },
  coverImage: {
    width: W,
    height: H,
  },
  plain: {
    flex: 1,
    padding: 14,
    justifyContent: "flex-end",
  },
  plainTitle: {
    fontFamily: fonts.display,
    fontSize: 15,
    color: CREAM,
  },
  // Par-dessus la couverture, débordant à droite
  stamp: {
    left: W * 1.12,
    top: H * 0.56,
    zIndex: 2000,
  },
  climb: {
    alignItems: "center",
  },
  figure: {
    flexDirection: "row",
  },
  figureText: {
    fontFamily: fonts.displayHero,
    letterSpacing: -4,
    color: CREAM,
  },
  of: {
    marginTop: -6,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: "rgba(255,246,236,0.75)",
  },
  thread: {
    marginTop: 22,
    width: THREAD,
    height: 14,
    justifyContent: "center",
  },
  threadFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    overflow: "hidden",
    justifyContent: "center",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  pearl: {
    position: "absolute",
    top: 0,
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    overflow: "hidden",
  },
});
