import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Piece } from '../closet';
import { capital, color, font, HEADING_MAX_SCALE } from '../look';
import { KINDS, type Kind } from '../matching/catalog';
import type { Idea, Outfit } from '../matching/suggest';
import { useLargeText } from '../platform';
import { pieceName, shortName } from '../scan/draft';
import { Arch, Drawing, Icon } from './Art';

/** One of her pieces, or an idea to buy, which has no photo. */
type Shown = Pick<Piece, 'kind' | 'colour'> & Partial<Pick<Piece, 'photo' | 'photoPath'>>;

const areaOf = ({ kind }: Shown) => KINDS[kind].area;
const LONG: Kind[] = ['kurti', 'long_kurta', 'tunic'];
const SHORT: Partial<Record<Kind, number>> = { shorts: 22, skirt: 32, capris: 34, playsuit: 52 };
const BACK_TO_FRONT = ['lower', 'full', 'upper', 'dupatta', 'footwear', 'other'];
const FEET = 85; // clothes end here, footwear starts

/** Her clean photo, or a drawing in its colour when it has none. */
export function Photo({ piece, position }: { piece: Shown; position: 'top' | 'bottom' | 'center' }) {
  if (!piece.photoPath) return <Drawing kind={piece.kind} colour={piece.colour} stand={position === 'bottom'} />;
  return <Image source={{ uri: piece.photo ?? undefined, cacheKey: piece.photoPath }} style={{ flex: 1 }} contentFit="contain" contentPosition={position} />;
}

/**
 * Where a piece goes, in % of the outfit's space. Photos come in any size, so each is fitted into
 * the place for its kind: a top rests on the waist line and a bottom hangs from it, so they meet.
 */
function place(piece: Shown, all: Shown[]) {
  const top = all.find((p) => areaOf(p) === 'upper');
  const long = !!top && LONG.includes(top.kind);
  const beside = (width: number) => ({ width, left: (100 - width) / 2 });
  if (all.length === 1) return { top: 12, height: 74, ...beside(86), position: 'center' as const };
  switch (areaOf(piece)) {
    case 'upper':
      // A saree covers most of its blouse.
      if (all.some((p) => areaOf(p) === 'full')) return { top: 7, height: 25, ...beside(60), position: 'bottom' as const };
      return { top: 7, height: long ? 48 : 35, ...beside(84), position: 'bottom' as const };
    case 'lower': {
      const waist = long ? 47 : 40;
      return { top: waist, height: Math.min(SHORT[piece.kind] ?? 100, FEET - waist), ...beside(piece.kind === 'ghagra' ? 88 : 70), position: 'top' as const };
    }
    case 'full': {
      const start = top ? 31 : 7;
      return { top: start, height: Math.min(SHORT[piece.kind] ?? 100, FEET - start), ...beside(84), position: 'top' as const };
    }
    case 'dupatta': return { top: 12, height: 66, width: 36, left: 62, position: 'top' as const };
    default: return { top: FEET + 1, height: 11, ...beside(44), position: 'center' as const };
  }
}

/** Clothes laid out as one look. */
export function Look({ pieces, width, arch = false }: { pieces: Shown[]; width: number; arch?: boolean }) {
  const layers = [...pieces].sort((a, b) => BACK_TO_FRONT.indexOf(areaOf(a)) - BACK_TO_FRONT.indexOf(areaOf(b)));
  const words = pieces.map((p, i) => (i ? shortName(p) : pieceName(p))).join(', ');
  return (
    <View accessible role="img" aria-label={words} style={{ width, height: width * 1.7 }}>
      {arch && <Arch />}
      {layers.map((piece, i) => {
        const { position, top, height, width: wide, left } = place(piece, pieces);
        return (
          <View key={i} style={{ position: 'absolute', top: `${top}%`, height: `${height}%`, width: `${wide}%`, left: `${left}%` }}>
            <Photo piece={piece} position={position} />
          </View>
        );
      })}
    </View>
  );
}

/** "White shirt, navy trousers and black flats", for an outfit she hasn't named */
export function clothesNames(pieces: Piece[]) {
  const names = pieces.map(shortName);
  const words = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join();
  return capital(words);
}

const PARTS: Partial<Record<Outfit['missing'][number], string>> = { dupatta: 'a dupatta', footwear: 'footwear' };

/** Why it works, and what it still needs. */
export function whyItWorks({ reason, missing }: Outfit) {
  return missing.length ? `${reason} Still needs ${missing.map((part) => PARTS[part]).join(' and ')}.` : reason;
}

/** "With your navy trousers": the main pieces that join the one she tapped. */
export function withYour({ pieces }: Outfit, tapped: string) {
  return `With your ${pieces.slice(0, 2).filter(({ id }) => id !== tapped).map(shortName).join(' and ')}`;
}

type PanelProps = { title: string; text: string; pieces: Shown[]; children?: React.ReactNode };

/** Words beside the outfit, or above it in large text. */
export function Panel({ title, text, pieces, children }: PanelProps) {
  const { width } = useWindowDimensions();
  const large = useLargeText();
  return (
    <View style={[styles.panel, large && { flexDirection: 'column', alignItems: 'stretch', gap: 12 }]}>
      <View style={[styles.words, large ? { paddingRight: 4 } : styles.beside]}>
        <View aria-live="polite" collapsable={false} style={{ gap: 8 }}>
          <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{title}</Text>
          <Text style={styles.text}>{text}</Text>
        </View>
        {children}
      </View>
      {pieces.length > 0 && (
        <View style={{ alignSelf: large ? 'center' : 'flex-end' }}>
          <Look arch pieces={pieces as Piece[]} width={Math.min(194, width * 0.47)} />
        </View>
      )}
    </View>
  );
}

/** Pieces she doesn't own that would go with this one. Each opens a search on Myntra. */
export function Ideas({ piece, ideas }: { piece: Piece; ideas: Idea[] }) {
  const large = useLargeText();
  const [failed, setFailed] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <View style={[styles.ideas, large && { flexDirection: 'column' }]}>
        {ideas.map((idea) => (
          <Pressable
            key={idea.link}
            role="link"
            aria-label={`${pieceName(idea)}, find it on Myntra`}
            onPress={() => Linking.openURL(idea.link).then(() => setFailed(false), () => setFailed(true))}
            style={({ pressed }) => [styles.idea, large ? { flexDirection: 'row' } : { flex: 1 }, pressed && { opacity: 0.8 }]}
          >
            <Look pieces={[piece, idea]} width={76} />
            <View style={[styles.ideaWords, large && { flex: 1, alignItems: 'flex-start' }]}>
              <Text style={[styles.ideaName, large && { textAlign: 'left' }]}>{pieceName(idea).split(' or ')[0]}</Text>
              <View style={styles.shop}>
                <Text style={styles.shopText}>Myntra</Text>
                <Icon name="leave" color={color.plum} size={15} />
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      <View aria-live="assertive" collapsable={false}>
        {failed && <Text style={styles.failed}>Myntra didn't open. Please try again.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingLeft: 20, paddingRight: 16 },
  beside: { flex: 1, alignSelf: 'center' },
  words: { paddingVertical: 16, gap: 12 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 31, letterSpacing: -0.56, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: color.inkSoft },
  ideas: { flexDirection: 'row', gap: 10 },
  idea: { alignItems: 'center', gap: 6, padding: 10, borderRadius: 20, backgroundColor: '#F6EFF4' },
  ideaWords: { alignItems: 'center', gap: 4 },
  ideaName: { textAlign: 'center', fontFamily: font.button, fontSize: 15, lineHeight: 19, color: color.ink },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shopText: { fontFamily: font.button, fontSize: 14, color: color.plum },
  failed: { fontFamily: font.button, fontSize: 15, color: color.plumDark },
});
