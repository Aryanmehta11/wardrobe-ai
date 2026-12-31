import type { Colour } from './matching/catalog';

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
