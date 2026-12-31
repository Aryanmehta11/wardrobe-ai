import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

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
