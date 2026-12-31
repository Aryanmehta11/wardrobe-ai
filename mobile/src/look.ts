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
