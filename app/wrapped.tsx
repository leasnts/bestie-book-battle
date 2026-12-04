/**
 * Le récap de fin de livre (#258), façon story : des diapos qui défilent seules
 * (toucher à droite = suivante, à gauche = précédente), la note et l'avis, puis
 * les affiches à partager. La croix ferme à tout moment.
 *
 * Ouvert avec `?id=<challenge>` : à la dernière page enregistrée, ou depuis le
 * raccourci de test du profil (build de dev). Avec `&demo=1` (ce raccourci) :
 * toutes les diapos, qui défilent comme pour de vrai, et un bouton « état » dans l'en-tête
 * des diapos qui en ont plusieurs (utils/wrappedDemo).
 *
 * Les diapos sans matière sont sautées : pas d'historique (livre marqué « Lu »
 * d'un coup) → ni jours, ni gros jour, ni profil ; pas de note au carnet → pas
 * de carnet ; tout le groupe a fini → pas de groupe.
 */

import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { RefreshCw, X } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import Animated, {
  FadeIn,
  FadeOut,
  Keyframe,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
  cancelAnimation,
  runOnJS,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GlassButton from "../components/ui/GlassButton";
import { CoverImage } from "../components/ui/BookCover";
import { CARD_LOOKS } from "../utils/cards";
import type { ProfileKey } from "../utils/wrapped";
import { BG, CREAM, CREAM_FILL, EASE, INK, WASH } from "../components/wrapped/parts";
import {
  BigDaySlide,
  DaysSlide,
  GroupSlide,
  NotesSlide,
  ProfileSlide,
  RateSlide,
} from "../components/wrapped/Slides";
import WrappedShare from "../components/wrapped/WrappedShare";
import BookIntro, { INTRO_DURATION } from "../components/wrapped/BookIntro";
import { useBookWrapped, type BookWrapped } from "../hooks/useBookWrapped";
import { saveMyRating } from "../services/supabase/ratings";
import { useAuthStore } from "../stores/authStore";
import { fonts } from "../utils/constants";
import {
  DEMO_PROFILES,
  DEMO_START,
  demoWrapped,
  type DemoState,
} from "../utils/wrappedDemo";
import { feel } from "../utils/feel";
import { oops } from "../utils/notice";

type SlideId =
  | "fin"
  | "jours"
  | "jour"
  | "carnet"
  | "groupe"
  | "profil"
  | "note"
  | "partage";

interface Slide {
  id: SlideId;
  bg: readonly [string, string];
  /** L'aquarelle de l'onboarding par-dessus le dégradé */
  wash?: boolean;
  /** Des halos aux couleurs de la carte, derrière elle */
  aura?: readonly [string, string];
  dark: boolean;
  /** Durée avant la suivante ; absente = on attend un geste (noter, partager) */
  dur?: number;
  /** La barre attend que la carte soit dévoilée pour se remplir */
  afterReveal?: boolean;
}

/** Le temps de chaque diapo qui passe seule (Lea, 2026-12-04 : 5 s) */
const SLIDE_DUR = 5000;

/** Le temps de voir la coche se dessiner avant de passer au partage */
const SAVED_HOLD = 750;

/** Le passage d'une diapo à l'autre */
const SWAP_IN = 350;
const SLIDE_IN = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE },
}).duration(250);
const SLIDE_OUT = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: -8 }], easing: EASE },
}).duration(150);

function slidesOf(data: BookWrapped): Slide[] {
  // Jamais de fond blanc : rouge, chocolat, beurre, l'aquarelle (Lea, 2026-12-03)
  const list: Slide[] = [
    { id: "fin", bg: BG.red, wash: true, dark: true, dur: INTRO_DURATION },
  ];
  if (data.stats) {
    list.push({ id: "jours", bg: BG.chocolate, dark: true, dur: SLIDE_DUR });
    list.push({ id: "jour", bg: BG.red, dark: true, dur: SLIDE_DUR });
  }
  if (data.notes.count > 0)
    list.push({ id: "carnet", bg: BG.chocolate, dark: true, dur: SLIDE_DUR });
  if (data.mates.length > 0)
    list.push({ id: "groupe", bg: BG.red, dark: true, dur: SLIDE_DUR });
  if (data.stats) {
    // Le fond vient de la carte, et deux halos des siennes derrière elle
    // (Lea, 2026-12-04) ; il s'en écarte assez pour qu'elle ressorte
    const key = data.stats.profile.key;
    const look = CARD_LOOKS[key];
    list.push({
      id: "profil",
      dur: SLIDE_DUR,
      afterReveal: true,
      bg: STAGES[key],
      // Une carte foncée s'éclaire de son motif (la lune, le cadran), une claire de sa couleur
      aura: [lum(look.body[0]) < 0.45 ? look.motifColor : look.body[0], look.spine[2] ?? look.spine[1]],
      dark: true,
    });
  }
  // L'aquarelle de l'ouverture revient pour noter (Lea, 2026-12-04)
  list.push({ id: "note", bg: BG.red, wash: true, dark: true });
  list.push({ id: "partage", bg: BG.chocolate, dark: true });
  return list;
}

/**
 * Le fond derrière chaque carte, de sa famille de couleurs : plus clair
 * qu'elle quand elle est presque noire (la chouette, le phénix), bien plus
 * profond sinon
 */
const STAGES: Record<ProfileKey, readonly [string, string]> = {
  chouette: ["#6a463b", "#3d2620"],
  chrono: ["#3e0f19", "#1c060b"],
  machine: ["#2a1310", "#120706"],
  fourmi: ["#4a3524", "#241810"],
  couette: ["#4a3a1e", "#21180b"],
  phenix: ["#5e1f22", "#2c0d10"],
};

/** La clarté d'une couleur #rrggbb, de 0 à 1 */
function lum(hex: string) {
  const ch = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return 0.2126 * ch(0) + 0.7152 * ch(1) + 0.0722 * ch(2);
}

/** Deux halos flous aux couleurs de la carte : l'un derrière elle, qui la décolle du fond, l'autre en bas */
function Aura({ tints }: { tints: readonly [string, string] }) {
  const { width, height } = useWindowDimensions();
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="auraA" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tints[0]} stopOpacity={0.55} />
          <Stop offset="0.5" stopColor={tints[0]} stopOpacity={0.2} />
          <Stop offset="1" stopColor={tints[0]} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="auraB" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={tints[1]} stopOpacity={0.38} />
          <Stop offset="0.5" stopColor={tints[1]} stopOpacity={0.13} />
          <Stop offset="1" stopColor={tints[1]} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width * 0.42} cy={height * 0.42} r={width * 0.85} fill="url(#auraA)" />
      <Circle cx={width * 0.95} cy={height * 0.82} r={width * 0.7} fill="url(#auraB)" />
    </Svg>
  );
}

/** La barre de progression d'une diapo : pleine, vide, ou qui se remplit */
function Bar({
  state,
  progress,
  dark,
}: {
  state: "done" | "todo" | "now";
  progress: { value: number };
  dark: boolean;
}) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === "done" ? 1 : state === "todo" ? 0 : progress.value) * 100}%`,
  }));
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: dark
            ? "rgba(255,240,230,0.28)"
            : "rgba(72,43,36,0.16)",
        },
      ]}
    >
      <Animated.View style={[styles.barFill, fill]}>
        <LinearGradient
          colors={dark ? CREAM_FILL : ["#633D32", "#482B24"]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const PROFILE_NAMES = [
  "La chouette",
  "Le chrono",
  "La machine",
  "La fourmi",
  "La couette",
  "Le phénix",
];
const NOTES_LABELS = ["23 notes", "1 note", "sans note phare"];

/** Le bouton d'état de la diapo en mode démo : son libellé, et l'état suivant */
function demoToggle(
  id: SlideId,
  s: DemoState,
): { label: string; next: DemoState } | null {
  switch (id) {
    case "fin":
      return {
        label: s.percent ? "En %" : "En pages",
        next: { ...s, percent: !s.percent },
      };
    case "profil":
    case "jours":
    case "jour":
      return {
        label: `${s.profile + 1}/${DEMO_PROFILES.length} ${PROFILE_NAMES[s.profile]}`,
        next: { ...s, profile: (s.profile + 1) % DEMO_PROFILES.length },
      };
    case "carnet":
      return {
        label: NOTES_LABELS[s.notes],
        next: { ...s, notes: ((s.notes + 1) % 3) as DemoState["notes"] },
      };
    case "groupe":
      return {
        label: `${s.mates} dedans`,
        next: { ...s, mates: (s.mates % 4) + 1 },
      };
    case "note":
    case "partage":
      return {
        label: s.rated ? "Déjà notée" : "Pas notée",
        next: { ...s, rated: !s.rated },
      };
  }
}

export default function WrappedScreen() {
  const { id, demo: demoParam } = useLocalSearchParams<{
    id: string;
    demo?: string;
  }>();
  const demo = __DEV__ && demoParam === "1";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((state) => state.user?.id);
  const { data: real, failed } = useBookWrapped(id);
  const [demoState, setDemoState] = useState(DEMO_START);
  const data = useMemo(
    () => (real && demo ? demoWrapped(real, demoState) : real),
    [real, demo, demoState],
  );
  const slides = useMemo(() => (data ? slidesOf(data) : []), [data]);
  // La démo garde la même diapo quand on change d'état
  const variant = demo ? JSON.stringify(demoState) : "";
  const [index, setIndex] = useState(0);
  const progress = useSharedValue(0);
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Ma note déjà donnée revient dans les étoiles
  useEffect(() => {
    if (!data?.rating) return;
    setRating(data.rating.rating ?? 0);
    setReview(data.rating.review ?? "");
  }, [data?.rating]);

  const toggleDemo = () => {
    const t = slide && demoToggle(slide.id, demoState);
    if (!t) return;
    feel("tic");
    setDemoState(t.next);
    if (t.next.rated !== demoState.rated) {
      setRating(t.next.rated ? 3.75 : 0);
      setReview(t.next.rated ? "Une claque. J’ai pleuré dans le métro" : "");
    }
  };

  const slide = slides[index];
  const go = useCallback(
    (to: number) => setIndex(Math.max(0, Math.min(slides.length - 1, to))),
    [slides.length],
  );

  // La carte du profil dévoilée : sa barre peut partir
  const [revealed, setRevealed] = useState(false);
  const reveal = useCallback(() => setRevealed(true), []);
  useEffect(() => setRevealed(false), [index, variant]);

  // La diapo avance seule à la fin de sa barre
  useEffect(() => {
    if (!slide) return;
    cancelAnimation(progress);
    progress.value = 0;
    if (slide.afterReveal && !revealed) return;
    // Les diapos qui attendent un geste (carte, note, partage) : barre pleine
    if (!slide.dur) {
      progress.value = 1;
      return;
    }
    progress.value = withTiming(
      1,
      { duration: slide.dur, easing: Easing.linear },
      (done) => {
        if (done) runOnJS(go)(index + 1);
      },
    );
  }, [index, slide, go, progress, revealed]);

  const close = () => {
    feel("fermer");
    router.back();
  };

  const save = async () => {
    if (!id || !userId) return;
    // Enregistrée : la coche se dessine dans le bouton, puis on passe à la suite
    const done = () => {
      feel("valider");
      setSaved(true);
      setTimeout(() => go(index + 1), SAVED_HOLD);
    };
    if (demo) {
      done();
      return;
    }
    setSaving(true);
    try {
      await saveMyRating(id, userId, {
        rating: rating > 0 ? rating : null,
        review,
      });
      done();
    } catch (error) {
      oops("Ta note ne s’est pas enregistrée", error, { retry: save });
    } finally {
      setSaving(false);
    }
  };

  if (!data || !slide) {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={BG.chocolate} style={StyleSheet.absoluteFill} />
        {failed && (
          <View style={[styles.header, { top: insets.top + 24 }]}>
            <Text style={styles.failed}>Le récap n’a pas pu se charger</Text>
            <GlassButton icon={X} onPress={close} accessibilityLabel="Fermer" />
          </View>
        )}
      </View>
    );
  }

  const fg = slide.dark ? CREAM : INK;
  // La carte du profil gère ses touchers elle-même (ouvrir, retourner, pencher)
  const tappable = !!slide.dur && !slide.afterReveal;
  const toggle = demo ? demoToggle(slide.id, demoState) : null;

  return (
    <View style={styles.screen}>
      {/* Le fond passe d'une diapo à l'autre en fondu enchaîné : l'ancien
          reste dessous le temps que le nouveau arrive */}
      <Animated.View
        key={`bg-${slide.id}`}
        entering={FadeIn.duration(SWAP_IN).easing(EASE)}
        exiting={FadeOut.duration(1).delay(SWAP_IN)}
        style={StyleSheet.absoluteFill}
      >
        <LinearGradient colors={slide.bg} style={StyleSheet.absoluteFill} />
        {slide.aura && <Aura tints={slide.aura} />}
        {slide.wash && (
          <Image
            source={WASH}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        )}
      </Animated.View>

      {/* Toucher à gauche : la précédente ; ailleurs : la suivante */}
      {tappable && (
        <View style={StyleSheet.absoluteFill}>
          <Pressable
            style={styles.tapLeft}
            onPress={() => go(index - 1)}
            accessibilityLabel="Diapo précédente"
          />
          <Pressable
            style={styles.tapRight}
            onPress={() => go(index + 1)}
            accessibilityLabel="Diapo suivante"
          />
        </View>
      )}

      {/* La diapo qui part s'efface vite en montant un peu, la suivante
          arrive (« page slide » de transitions.dev) */}
      <Animated.View
        key={slide.id + variant}
        entering={SLIDE_IN}
        exiting={SLIDE_OUT}
        style={[StyleSheet.absoluteFill, slide.id === "fin" && styles.above]}
        pointerEvents="box-none"
      >
        <View
          style={[StyleSheet.absoluteFill, { top: insets.top - 47 }]}
          pointerEvents={tappable ? "none" : "box-none"}
        >
          {slide.id === "fin" && <BookIntro data={data} />}
          {slide.id === "jours" && <DaysSlide data={data} />}
          {slide.id === "jour" && <BigDaySlide data={data} />}
          {slide.id === "carnet" && <NotesSlide data={data} />}
          {slide.id === "groupe" && <GroupSlide data={data} />}
          {slide.id === "profil" && (
            <ProfileSlide
              data={data}
              onNext={() => go(index + 1)}
              onPrev={() => go(index - 1)}
              onRevealed={reveal}
            />
          )}
          {slide.id === "note" && (
            <RateSlide
              rating={rating}
              review={review}
              onRating={setRating}
              onReview={setReview}
              onLater={() => go(index + 1)}
              onSave={save}
              saving={saving}
              saved={saved}
              bottom={insets.bottom}
            />
          )}
          {slide.id === "partage" && (
            <WrappedShare data={data} rating={rating} bottom={insets.bottom} />
          )}
        </View>
      </Animated.View>

      {/* Les barres, le livre, la croix */}
      <View style={[styles.bars, { top: insets.top + 6 }]} pointerEvents="none">
        {slides.map((s, i) => (
          <Bar
            key={s.id}
            state={i < index ? "done" : i > index ? "todo" : "now"}
            progress={progress}
            dark={slide.dark}
          />
        ))}
      </View>
      <View
        style={[styles.header, { top: insets.top + 20 }]}
        pointerEvents="box-none"
      >
        <View style={styles.book}>
          {data.cover && (
            <CoverImage uri={data.cover} style={styles.bookCover} />
          )}
          <Text style={[styles.bookTitle, { color: fg }]} numberOfLines={1}>
            {data.book.book_title}
          </Text>
        </View>
        {toggle && (
          <Pressable
            onPress={toggleDemo}
            style={styles.demo}
            accessibilityLabel={`État suivant : ${toggle.label}`}
          >
            <LinearGradient
              colors={CREAM_FILL}
              style={StyleSheet.absoluteFill}
            />
            <RefreshCw size={14} color={INK} />
            <Text style={styles.demoText} numberOfLines={1}>
              {toggle.label}
            </Text>
          </Pressable>
        )}
        <GlassButton
          icon={X}
          onPress={close}
          accessibilityLabel="Fermer le récap"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#2e1b16",
  },
  tapLeft: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: "30%",
  },
  tapRight: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "70%",
  },
  bars: {
    position: "absolute",
    left: 12,
    right: 12,
    flexDirection: "row",
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  barFill: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  // L'ouverture passe par-dessus les barres et la croix, le temps du zoom
  above: {
    zIndex: 10,
  },
  header: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  book: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  bookCover: {
    width: 20,
    height: 30,
    borderRadius: 3,
  },
  bookTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    opacity: 0.85,
    flexShrink: 1,
  },
  demo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    overflow: "hidden",
    marginLeft: "auto",
  },
  demoText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: INK,
  },
  failed: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: CREAM,
  },
});
