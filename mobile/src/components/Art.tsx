import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { SWATCH } from '../look';
import { KINDS, type Colour, type Kind } from '../matching/catalog';

type KurtiColors = { body: string; edge: string; trim: string; flower?: { petal: string; stem: string } };

const TEAL: KurtiColors = { body: '#2F6F73', edge: '#17474A', trim: '#E3B54A' };
const PINK: KurtiColors = {
  body: '#C4456B',
  edge: '#7E2340',
  trim: '#F2C94C',
  flower: { petal: '#F2C94C', stem: '#F7DE8A' },
};
const MUSTARD: KurtiColors = {
  body: '#D99A1C',
  edge: '#8A5A06',
  trim: '#7B1E3A',
  flower: { petal: '#7B1E3A', stem: '#5E7A34' },
};

const CREAM = '#FBE9B8';
const SHADE = '#1A0814';
const FLOWERS_AT = [
  [72, 104], [128, 104], [100, 118], [74, 140], [126, 140], [100, 156], [70, 176],
  [130, 176], [100, 194], [64, 212], [136, 212], [98, 230], [60, 240], [140, 240],
];
const PETALS_AT = [[0, -4.6], [4.4, -1.4], [2.7, 3.7], [-2.7, 3.7], [-4.4, -1.4]];
const BUTTONS_AT = [[100, 50, 2], [100, 62, 2], [100, 74, 2], [84, 35, 1.5], [116, 35, 1.5]];

/** One kurti on its hanger, drawn in a 200 x 280 space. */
function Kurti({ body, edge, trim, flower }: KurtiColors) {
  return (
    <>
      <Path d="M100 22 V8 C100 0 110 -2 110 -12 A10 10 0 0 0 90 -12" fill="none" stroke="#CFC4CB" strokeWidth={5} strokeLinecap="round" />
      <Path d="M48 32 L100 18 L152 32" fill="none" stroke="#9A6A34" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M76 20 C84 11 116 11 124 20 C116 45 84 45 76 20 Z" fill={edge} />
      <Path
        d="M76 20 C84 45 116 45 124 20 L146 27 C158 31 165 42 169 56 L189 129 L160 141 L143 98 C142 132 149 162 153 192 L165 264 Q100 273 35 264 L47 192 C51 162 58 132 57 98 L40 141 L11 129 L31 56 C35 42 42 31 54 27 Z"
        fill={body}
        stroke={edge}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <Path
        d="M57 96 C62 150 56 205 47 265 L66 267 C70 210 70 146 57 96 Z M143 96 C136 150 144 205 153 265 L132 268 C128 210 130 146 143 96 Z M31 58 L11 129 L22 134 L44 66 Z M169 58 L189 129 L176 135 L152 66 Z"
        fill={SHADE}
        opacity={0.13}
      />
      <Path
        d="M90 120 C89 176 84 226 80 269 L92 270 C95 220 95 170 90 120 Z M116 130 C115 180 119 226 121 269 L112 270 C109 220 110 170 116 130 Z"
        fill={SHADE}
        opacity={0.09}
      />
      <Path
        d="M74 60 C78 130 74 200 69 267 L77 268 C84 200 86 120 74 60 Z M126 64 C124 130 126 200 131 267 L125 268 C117 200 116 120 126 64 Z"
        fill="#fff"
        opacity={0.16}
      />
      {flower &&
        FLOWERS_AT.map(([x, y]) => (
          <G key={`${x} ${y}`} transform={`translate(${x} ${y})`}>
            <Path d="M0 5 Q-1 10 0 14 M0 11 Q5 10 6 6 M0 11 Q-5 10 -6 6" fill="none" stroke={flower.stem} strokeWidth={1.6} strokeLinecap="round" />
            {PETALS_AT.map(([cx, cy]) => (
              <Circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={3.2} fill={flower.petal} />
            ))}
            <Circle r={2} fill={CREAM} />
          </G>
        ))}
      <Path d="M76 20 C84 45 116 45 124 20" fill="none" stroke={trim} strokeWidth={6} />
      <Path d="M94 38 H106 V86 L100 93 L94 86 Z" fill={trim} />
      {BUTTONS_AT.map(([cx, cy, r]) => (
        <Circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={r} fill={CREAM} />
      ))}
      <Path d="M37 252 Q100 261 163 252 L165 264 Q100 273 35 264 Z" fill={trim} />
      <Path d="M39 247 Q100 256 161 247" fill="none" stroke={trim} strokeWidth={1.8} />
      <Path d="M44 259 Q100 267 156 259" fill="none" stroke={CREAM} strokeWidth={3} strokeDasharray={[0.1, 8]} strokeLinecap="round" />
      <Path d="M14 119 L43 131 L40 141 L11 129 Z M186 119 L157 131 L160 141 L189 129 Z" fill={trim} />
    </>
  );
}

/** The brass rail with three kurtis. The rail runs past both edges, whatever the width. */
export function KurtiRail({ height }: { height: number }) {
  return (
    <View accessible role="img" aria-label="Three kurtis hanging on a wardrobe rail: teal, mustard and pink">
      <Svg width="100%" height={height} viewBox="45 30 300 338.5">
        <Path d="M-2000 48 H2400" stroke="#D9A92B" strokeWidth={8} />
        <Path d="M-2000 53 H2400" stroke="#8A5E14" strokeWidth={2} />
        <G transform="translate(-58 60) scale(1.02)">
          <Kurti {...TEAL} />
        </G>
        <G transform="translate(248 60) scale(1.02)">
          <Kurti {...PINK} />
        </G>
        <G transform="translate(85 60) scale(1.1)">
          <Kurti {...MUSTARD} />
        </G>
      </Svg>
    </View>
  );
}

/** Decoration for an empty closet: the rail with bare hangers. */
export function EmptyRail() {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height={52} viewBox="0 0 390 52">
        <Path d="M-2000 3 H2400" stroke="#C08A2B" strokeWidth={6} />
        <Path d="M-2000 7 H2400" stroke="#8A5E14" strokeWidth={2} />
        {[91, 195, 299].map((x) => (
          <G key={x} transform={`translate(${x - 40} 5)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <Path d="M40 20 V13 C40 9 46 9 46 4 A6 6 0 0 0 34 4" stroke="#6B5A66" strokeWidth={2.6} />
            <Path d="M12 33 L40 19 L68 33" stroke="#9A6A34" strokeWidth={5} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** The W-and-hanger mark, for plum backgrounds. Always sits beside words, so it is decoration. */
export function Logo({ size }: { size: number }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <G fill="none" strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M13 38 L32 82 M87 38 L68 82" stroke="#fff" />
          <Path d="M32 82 L50 46 L68 82 M50 46 V40 C50 34 59 33 59 24.5 A9 9 0 0 0 41 24.5" stroke="#F2B233" />
        </G>
      </Svg>
    </View>
  );
}

export function CameraIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4Z" />
      <Circle cx={12} cy={13} r={3.4} />
    </Svg>
  );
}

export function HeartIcon({ color, filled }: { color: string; filled: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20Z" />
    </Svg>
  );
}

export function CloseIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Path d="M6 6 18 18M18 6 6 18" />
    </Svg>
  );
}

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  pencil: 'M4 20l1-4L16 5l3 3L8 19Z',
  hanger: 'M12 9V8a2.2 2.2 0 1 0-2.2-2.2M12 9l9 7.2c.8.7.4 1.8-.6 1.8H3.6c-1 0-1.4-1.1-.6-1.8L12 9Z',
  bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  bookmark: 'M7 4h10v16l-5-4-5 4Z',
  picture: 'M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 16l5-5 4 4 2-2 5 4',
  person: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 20c1-4.5 4-6 8-6s7 1.5 8 6',
  camera: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4ZM8.6 13a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0',
  door: 'M14 5H5v14h9M10 12h11M17 8l4 4-4 4',
  leave: 'M14 5h5v5M19 5l-9 9M17 14v5H5V7h5',
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, color, size = 22, filled = false }: { name: IconName; color: string; size?: number; filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
    </Svg>
  );
}

/** The pale doorway an outfit stands in; it stretches to fill its place. */
export function Arch() {
  return (
    <Svg style={{ position: 'absolute' }} width="100%" height="100%" viewBox="0 0 200 360" preserveAspectRatio="none">
      <Path
        d="M0 360 V128 C0 108 14 104 17 92 C21 76 38 76 43 62 C49 44 68 46 74 31 C79 17 92 14 100 0 C108 14 121 17 126 31 C132 46 151 44 157 62 C162 76 179 76 183 92 C186 104 200 108 200 128 V360 Z"
        fill="#fff"
        opacity={0.5}
      />
    </Svg>
  );
}

/** One hanger on the rail: with shoulders for tops, with clips for bottoms. */
export function Hanger({ clips }: { clips: boolean }) {
  return (
    <Svg width={64} height={27} viewBox="0 0 80 34" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M40 20 V13 C40 9 46 9 46 4 A6 6 0 0 0 34 4" stroke="#6B5A66" strokeWidth={2.6} />
      <Path d={clips ? 'M18 23 H62' : 'M12 33 L40 19 L68 33'} stroke="#9A6A34" strokeWidth={5} />
      {clips && <Path d="M26 22 V33 M54 22 V33" stroke="#6B5A66" strokeWidth={6} strokeLinecap="butt" />}
    </Svg>
  );
}

/** Outlines for clothes without a photo, each with the box it is drawn in. */
const SHAPES = {
  shirt: ['12 22 176 200', 'M72 24 L48 33 C38 38 33 48 30 60 L13 120 L43 131 L58 94 C59 136 57 176 55 212 Q100 226 145 212 C143 176 141 136 142 94 L157 131 L187 120 L170 60 C167 48 162 38 152 33 L128 24 L100 46 Z'],
  kurti: ['9 15 182 257', 'M76 20 C84 45 116 45 124 20 L146 27 C158 31 165 42 169 56 L189 129 L160 141 L143 98 C142 132 149 162 153 192 L165 264 Q100 273 35 264 L47 192 C51 162 58 132 57 98 L40 141 L11 129 L31 56 C35 42 42 31 54 27 Z'],
  trousers: ['53 186 94 196', 'M63 188 H137 C140 240 143 310 145 380 H110 L100 240 L90 380 H55 C57 310 60 240 63 188 Z'],
  palazzo: ['8 12 184 260', 'M62 14 H138 C145 56 162 156 190 264 Q149 273 108 266 L101 112 L92 266 Q51 273 10 264 C38 156 55 56 62 14 Z'],
  shorts: ['42 194 116 96', 'M58 196 H142 L156 288 H106 L100 240 L94 288 H44 Z'],
  skirt: ['-1 188 202 200', 'M62 190 H138 C150 240 176 310 199 370 Q100 398 1 370 C24 310 50 240 62 190 Z'],
  dress: ['18 14 164 264', 'M66 16 L82 16 Q100 52 118 16 L134 16 C132 60 132 84 128 104 C146 156 166 212 180 262 Q100 288 20 262 C34 212 54 156 72 104 C68 84 68 60 66 16 Z'],
  dupatta: ['38 18 124 234', 'M40 20 H160 V250 H40 Z M40 44 H160 M40 226 H160'],
  shoes: ['8 8 104 84', 'M34 10 C50 10 54 26 50 44 C47 58 52 90 34 90 C14 90 18 58 15 44 C10 26 18 10 34 10 Z M86 10 C102 10 110 26 105 44 C102 58 106 90 86 90 C68 90 73 58 70 44 C66 26 70 10 86 10 Z M14 38 Q32 26 51 38 M69 38 Q88 26 106 38'],
  jacket: ['12 24 176 204', 'M72 26 L44 38 L14 150 L44 160 L56 110 V226 H144 V110 L156 160 L186 150 L156 38 L128 26 L100 60 Z M100 60 V226'],
  swatch: ['0 0 100 100', 'M20 2 H80 Q98 2 98 20 V80 Q98 98 80 98 H20 Q2 98 2 80 V20 Q2 2 20 2 Z'],
} as const;

function shapeOf(kind: Kind): keyof typeof SHAPES {
  switch (KINDS[kind].area) {
    case 'upper': return ['kurti', 'long_kurta', 'tunic'].includes(kind) ? 'kurti' : 'shirt';
    case 'lower':
      if (kind === 'shorts') return 'shorts';
      if (kind === 'skirt' || kind === 'ghagra') return 'skirt';
      return ['palazzo', 'sharara', 'salwar', 'patiala', 'dhoti_pants'].includes(kind) ? 'palazzo' : 'trousers';
    case 'full': return 'dress';
    case 'footwear': return 'shoes';
    case 'dupatta': return 'dupatta';
    default: return kind === 'jacket' || kind === 'sherwani' ? 'jacket' : 'swatch';
  }
}

/** A drawing in the piece's colour, for ideas to buy and pieces saved without a photo. */
export function Drawing({ kind, colour, stand }: { kind: Kind; colour: Colour; /** Rest on the bottom of its place instead of hanging from the top. */ stand: boolean }) {
  const [box, path] = SHAPES[shapeOf(kind)];
  return (
    <Svg width="100%" height="100%" viewBox={box} preserveAspectRatio={stand ? 'xMidYMax meet' : 'xMidYMin meet'}>
      <Path d={path} fill={SWATCH[colour]} stroke="#5F5869" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}
