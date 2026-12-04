/**
 * GoalTrack — la piste du livre, de 0 à 100 %.
 *
 * C'est la couture de Ma page en petit (Lea, 2026-10-01 : la barre lisse
 * détonnait à côté des cadres brodés) :
 *
 * - le **fil** en point avant, un point tous les quelques points : chocolat
 *   jusqu'à moi, sable après — la même matière que la règle de Ma page et les
 *   autocollants brodés ;
 * - les **caps** et la **fin** sont des nœuds de broderie : rouge une fois
 *   dépassés, sable sinon. Plus de date sous le cap en cours (Lea, 2026-10-01) :
 *   on la trouve dans la fiche du livre ;
 * - **le groupe** : là où le fil passe du chocolat au sable, à la moyenne du
 *   groupe, comme la fiche du livre (Lea, 2026-11-10 ; seule, c'est moi). Plus de pastille ni
 *   de loupe (2026-10-01) ;
 * - le repère de gauche (J-x) dit le temps qu'il reste, la date de fin est au bout.
 *   La date de fin est facultative : sans elle, ni J-x ni date, la ligne disparaît.
 * - `marker` : un repère posé sous ce point, qui avance avec le fil (l'accueil y met
 *   mon %, Lea, 2026-11-10). Borné : jamais avant le départ, et près de la fin
 *   il se cale contre la date sans la chevaucher.
 *
 * Tout est en pourcentage : les caps aussi, pour tomber au même endroit quelle
 * que soit l'édition de chacun.
 */

import { CheckIcon } from 'lucide-react-native';
import React, { useState } from 'react';
import Svg, { Circle, Defs, G, RadialGradient, Stop } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, inkAlpha, lowki } from '../../utils/constants';
import { formatTrackDate, type TrackCap } from '../../utils/track';

interface GoalTrackProps {
  /** Où en est la piste, 0 à 100 : le groupe, sa moyenne comme dans la fiche du livre (la mienne si je suis seule) */
  percent: number;
  /** Vrai à plusieurs : la piste dit où en est le groupe, pas moi */
  group?: boolean;
  caps: TrackCap[];
  /** Date de fin du livre, affichée au bout de la piste */
  endDate: string | null;
  /** Repère posé au début de la ligne des dates, sous le départ de la piste (le J-x) */
  leadingLabel?: React.ReactNode;
  /** Repère centré sous le point du fil, sur la ligne des dates */
  marker?: React.ReactNode;
}

export default function GoalTrack({ percent: progress, group = false, caps, endDate, leadingLabel, marker }: GoalTrackProps) {
  const currentCap = caps.find((cap) => cap.state === 'current') ?? null;
  // Largeur de la piste, pour placer les points du fil
  const [width, setWidth] = useState(0);
  // Un cap à 100 % et la fin tombent sur le même nœud : un seul
  const knots = [...new Set([...caps.map((cap) => cap.percent), ...(endDate ? [100] : [])])];
  const meX = (width * progress) / 100;
  // Largeurs du repère et de la date, pour borner le repère
  const [markerWidth, setMarkerWidth] = useState(0);
  const [dateWidth, setDateWidth] = useState(0);
  const markerMax = (endDate ? width + END_OVERHANG - dateWidth - MARKER_GAP : width + LEAD_OVERHANG) - markerWidth;
  const markerLeft = Math.max(-LEAD_OVERHANG, Math.min(meX - markerWidth / 2, markerMax));

  return (
    <View accessible accessibilityLabel={trackLabel(progress, group, currentCap, endDate)}>
      <View style={styles.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <>
            {/* Un peu plus large que la piste : sinon les nœuds du bout sont coupés en deux */}
            <Svg width={width + 2 * KNOT_PAD} height={TRACK_HEIGHT} style={styles.seam}>
              <KnotGradients />
              <G transform={`translate(${KNOT_PAD} 0)`}>
                <Seam width={width} readUntil={meX} />
                {knots.map((percent) => (
                  <Knot key={percent} x={(width * percent) / 100} reached={percent <= progress} />
                ))}
              </G>
            </Svg>
          </>
        )}
      </View>

      {/* Sans date de fin ni J-x, pas de ligne vide sous la piste */}
      {(leadingLabel || endDate || marker) && (
        <View style={styles.labels}>
          {/*
            Les dates sont posées à un endroit précis de la piste : elles suivent
            le réglage système, mais de façon bornée, sinon elles se chevauchent
            et ne désignent plus rien. Même règle que le chiffre du sélecteur.
          */}
          {leadingLabel && <View style={styles.leading}>{leadingLabel}</View>}
          {marker && (
            <View
              style={[styles.marker, { left: markerLeft, opacity: markerWidth > 0 && width > 0 ? 1 : 0 }]}
              onLayout={(e) => setMarkerWidth(e.nativeEvent.layout.width)}
            >
              {marker}
            </View>
          )}
          {endDate && (
            <Text
              style={[styles.label, styles.endLabel]}
              maxFontSizeMultiplier={1.3}
              onLayout={(e) => setDateWidth(e.nativeEvent.layout.width)}
            >
              {formatTrackDate(endDate)}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

/** Les dégradés des nœuds : bombés, éclairés en haut à gauche */
export function KnotGradients() {
  return (
    <Defs>
      <RadialGradient id="knotReached" cx="35%" cy="30%" r="80%">
        <Stop offset="0" stopColor="#bc6271" />
        <Stop offset="0.55" stopColor={colors.accent} />
        <Stop offset="1" stopColor={lowki.red.dark} />
      </RadialGradient>
      <RadialGradient id="knotAhead" cx="35%" cy="30%" r="80%">
        <Stop offset="0" stopColor="#f4ece1" />
        <Stop offset="0.6" stopColor={SAND} />
        <Stop offset="1" stopColor="#b9a891" />
      </RadialGradient>
    </Defs>
  );
}

/**
 * Le fil en points ronds : chocolat jusqu'à `readUntil`, sable après. Partagé
 * avec la piste du carnet (`NotesTrack`) et la case Progression : un seul fil
 * dans l'app. `readColor` encre la partie lue autrement (le rouge de « moi »).
 */
export function Seam({
  width,
  readUntil,
  y = TRACK_HEIGHT / 2,
  readColor = THREAD_READ,
  aheadColor = THREAD_AHEAD,
  r = STITCH_R,
  step = STITCH_STEP,
}: {
  width: number;
  readUntil: number;
  y?: number;
  readColor?: string;
  aheadColor?: string;
  /** Rayon d'un point et pas entre deux, pour un fil plus gros */
  r?: number;
  step?: number;
}) {
  const stitches = [];
  for (let x = 0; x <= width; x += step) {
    stitches.push(
      <Circle key={x} cx={x} cy={y} r={r} fill={x < readUntil ? readColor : aheadColor} />,
    );
  }
  return <>{stitches}</>;
}

function Knot({ x, reached }: { x: number; reached: boolean }) {
  return (
    <Circle
      cx={x}
      cy={TRACK_HEIGHT / 2}
      r={KNOT_R}
      fill={reached ? 'url(#knotReached)' : 'url(#knotAhead)'}
    />
  );
}

/** Ce que VoiceOver lit : la piste en une phrase, puisqu'elle n'en porte aucune */
function trackLabel(progress: number, group: boolean, currentCap: TrackCap | null, endDate: string | null) {
  const parts = [`${group ? 'Le groupe en est' : "J'en suis"} à ${Math.round(progress)} pour cent du livre`];
  if (currentCap) {
    parts.push(
      `prochain cap à ${Math.round(currentCap.percent)} pour cent, le ${formatTrackDate(currentCap.deadline)}`,
    );
  }
  if (endDate) parts.push(`fin le ${formatTrackDate(endDate)}`);
  return parts.join(', ');
}

// ─── Styles ────────────────────────────────────────────────────────

const TRACK_HEIGHT = 28;
/** Ce que la date (à droite) et le départ (à gauche) débordent de la piste */
const END_OVERHANG = 5;
const LEAD_OVERHANG = 7;
/** L'air entre le repère et la date quand il la rattrape */
const MARKER_GAP = 10;
/** Le fil : un point rond de 2,2 pt tous les 5 pt (les points de la règle de Ma page, en petit) */
const STITCH_STEP = 5;
const STITCH_R = 1.1;
/** Les couleurs du fil de Ma page (milieu de ses dégradés) */
const THREAD_READ = '#56342b';
const THREAD_AHEAD = '#d6ccbf';
export const SAND = '#d8cbbb';
export const KNOT_R = 3.4;
/** Ce que le dessin du fil déborde de la piste, de chaque côté */
const KNOT_PAD = KNOT_R + 1;

// Gardés pour les pistes des autres écrans (ParticipantTimeline, ProgressGauge)
export const RAIL_HEIGHT = 6;
/** Diamètre des étapes : un peu plus gros que la barre */
export const STEP_SIZE = 9;
/** Le vide découpé dans la barre tout autour d'une étape */
export const STEP_GAP = 2;
/** Le fond de la barre : l'encre à 10 % */
export const RAIL_COLOR = inkAlpha(0.1);
/** Gris des étapes pas encore atteintes : le gris de la barre, mais opaque */
const STEP_AHEAD = '#e4dfdb';
/** Le club, à côté de moi (rouge) : le beurre de la charte Lowki, en dégradé */
export const CLUB_GRADIENT = [lowki.butter.light, lowki.butter.dark] as const;
/** Étape dépassée par le club seulement : la même couleur que sa barre (milieu du dégradé) */
const STEP_CLUB = '#e6d58b';

/**
 * Une étape de la piste, en plus gros, hors de la piste (la liste des caps de
 * la fiche du livre) : même rond, même couleur, et une coche quand c'est MOI
 * qui l'ai dépassée — pas quand seul le club l'a fait.
 */
export function CapDot({
  percent,
  myPercent,
  clubPercent,
  size = 18,
}: {
  percent: number;
  myPercent: number;
  clubPercent: number;
  size?: number;
}) {
  const mine = percent <= myPercent;
  return (
    <View
      style={[
        styles.capDot,
        { width: size, height: size, borderRadius: size / 2 },
        stepStyle(percent, myPercent, clubPercent),
      ]}
    >
      {mine && <CheckIcon size={size * 0.6} color={colors.white} strokeWidth={3.2} />}
    </View>
  );
}

/** Couleur d'une étape : celle de la barre qui l'a dépassée (moi, sinon le club) */
function stepStyle(percent: number, myPercent: number, clubPercent: number) {
  if (percent <= myPercent) return styles.stepReached;
  if (percent <= clubPercent) return styles.stepClub;
  return styles.stepAhead;
}

const styles = StyleSheet.create({
  track: {
    height: TRACK_HEIGHT,
    marginHorizontal: 7,
  },
  seam: {
    position: 'absolute',
    top: 0,
    left: -KNOT_PAD,
  },

  // La fiche du livre : les caps en ronds pleins (CapDot)
  capDot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepReached: {
    backgroundColor: colors.accent,
  },
  // Gris opaque de la même teinte que la barre : un gris transparent laissait
  // voir la barre à travers le point
  stepAhead: {
    backgroundColor: STEP_AHEAD,
  },
  stepClub: {
    backgroundColor: STEP_CLUB,
  },

  labels: {
    minHeight: 17,
    marginTop: 2,
    marginHorizontal: 7,
  },
  label: {
    position: 'absolute',
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.textSecondary,
  },
  endLabel: {
    right: -END_OVERHANG,
  },
  marker: {
    position: 'absolute',
    top: 0,
  },
  // Aligné sur le départ de la piste (qui déborde de 7 pt de chaque côté)
  leading: {
    position: 'absolute',
    left: -LEAD_OVERHANG,
  },
});
