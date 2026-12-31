import type { Colour, Mood } from './matching/catalog';

// Colours and fonts for the new screens. (theme.ts belongs to the July screens.)
export const color = {
  plum: '#8A1C52', // anything tappable
  plumDark: '#6B123D',
  onPlum: '#F6DCE7',
  ink: '#1F1A26',
  inkSoft: '#2E2636',
  white: '#fff',
  tint: '#A8CDD6',
  splash: '#faf3ef', // same as the splash screen in app.json
} as const;

export const font = {
  heading: 'BricolageGrotesque_700Bold',
  text: 'Figtree_400Regular',
  button: 'Figtree_600SemiBold',
} as const;

// Headings are already big, so they grow with the phone's text size only this far.
export const HEADING_MAX_SCALE = 1.5;

/** What each colour looks like as a dot she can tap. */
export const SWATCH: Record<Colour, string> = {
  black: '#1f1e21', white: '#ffffff', grey: '#8a8a8c', beige: '#d6c4a5', brown: '#654328', navy: '#1e264b', denim: '#547094',
  gold: '#c9a13b', silver: '#c3c6cc', red: '#c81e28', maroon: '#6e1426', orange: '#eb7823', yellow: '#f5d746', mustard: '#cd9623',
  green: '#2d7d41', teal: '#14787d', blue: '#285ac8', purple: '#6e3296', pink: '#e66ea0',
};

/** Each mood's background, its words on Home, and what to scan when there is nothing to wear for it. */
export const MOOD: Record<Mood, { tint: string; ready: string; occasion: string; scan: string }> = {
  office: { tint: '#A8CDD6', ready: 'Ready for the office', occasion: 'the office', scan: 'Scan a shirt or kurti, and trousers or a palazzo.' },
  formal: { tint: '#BCC4DE', ready: 'Ready for a formal day', occasion: 'a formal day', scan: 'Scan a shirt and trousers, or a dress and heels.' },
  casual: { tint: '#C3D59B', ready: 'Ready for a day out', occasion: 'a day out', scan: 'Scan a t-shirt or kurti, and jeans.' },
  festive: { tint: '#F4B49B', ready: 'Ready for a festival', occasion: 'a festival', scan: 'Scan a kurti and a palazzo, or a saree and its blouse.' },
  wedding: { tint: '#F2A9C0', ready: 'Ready for a wedding', occasion: 'a wedding', scan: 'Scan a saree and its blouse, or a dressy kurta and a sharara.' },
  fusion: { tint: '#CDB6E6', ready: 'Ready to mix it up', occasion: 'a fusion look', scan: 'Scan a shirt or crop top, and a ghagra or palazzo.' },
};
export const FAVOURITE_TINT = '#F3B3C6';

export const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

export const NOT_SAVED = "That isn't saved. Check your internet and try again.";
