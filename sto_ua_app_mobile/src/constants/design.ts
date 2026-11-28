import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Design tokens of the "light blueprint" design, ported from
 * frontend_ssr/src/app/globals.css. Change a value there and here together.
 *
 * The web names the accent "orange" (it started out orange and later turned
 * blue); here it is `accent`, and the comments give the web variable.
 */
export const colors = {
  // Surfaces
  paper: '#f7f5f0', // --paper: the screen background
  surface: '#ffffff', // --surface: cards
  surfaceMuted: '#faf9f6', // --surface-muted
  sand: '#f2efe8', // --sand

  // Lines
  line: '#e4e0d7', // --line
  lineSoft: '#eeeae2', // --line-soft
  lineChip: '#cfcac0', // --line-chip
  lineDisabled: '#ddd9d0', // --line-disabled
  // Form controls need 3:1 against white (WCAG 1.4.11).
  lineInput: '#8f8a80', // --line-input

  // Text
  ink: '#1c1c1a', // --ink
  ink2: '#3f3e3a', // --ink-2
  textMuted: '#47463f', // --text-muted
  textSubtle: '#5c5b55', // --text-subtle
  textDisabled: '#6b6862', // --text-disabled
  placeholder: '#75716a', // --placeholder

  // Accent. Text on it is ink, never white (white fails 4.5:1).
  accent: '#4689DB', // --orange
  accentDeep: '#386cac', // --orange-deep
  accentDarker: '#22436c', // --orange-darker
  accentSoft: '#b0c8e7', // --peach
  accentSoftPressed: '#9fbbe0',
  accentLine: '#73a0d6', // --peach-line
  accentText: '#22436c', // --peach-text
  accentRing: 'rgba(70, 137, 219, 0.18)',

  // Blueprint drawings
  bpBg: '#eff1f3', // --bp-bg
  bpGrid: '#e0e1e2', // --bp-grid
  bpGridMinor: '#dadbdc', // --bp-grid-minor
  bpBorder: '#c7c8c9', // --bp-border
  bpLine: '#464646', // --bp-line
  bpDim: '#434343', // --bp-dim
  bpText: '#464646', // --bp-text
  // Line work of the SVG drawings. Too light for small text, so captions keep
  // bpDim and bpText.
  bpDrawing: '#75716a', // --bp-drawing

  // States
  green: '#0d6900', // --green
  greenPressed: '#0a5400',
  greenBg: '#e6f2e8', // --green-bg
  greenBorder: '#bfdcc4',
  warnBg: '#fff6e5', // --warn-bg
  warnBorder: '#f3dcae', // --warn-border
  warnText: '#4d3a10', // --warn-text
  warnIcon: '#8a5a00', // --warn-icon
  danger: '#a93226', // --danger
  dangerStrong: '#c0392b', // --danger-strong
  dangerBorder: '#f1c3bd', // --danger-border
  dangerBg: '#fdf0ee', // --danger-bg
  inactiveBg: '#efede8',
  inactiveText: '#4a4943',

  backdrop: 'rgba(28, 28, 26, 0.55)',
} as const;

export const radius = {
  sm: 10, // --radius-sm
  base: 12, // --radius
  md: 16, // --radius-md
  lg: 20, // --radius-lg
  xl: 24, // --radius-xl
  pill: 999,
} as const;

// React Native 0.76+ draws CSS box shadows on both platforms, so the web's
// shadows carry over as they are.
export const shadows = {
  card: { boxShadow: '0 1px 2px rgba(28, 28, 26, 0.04), 0 8px 24px rgba(28, 28, 26, 0.05)' },
  raised: { boxShadow: '0 1px 2px rgba(28, 28, 26, 0.04), 0 12px 32px rgba(28, 28, 26, 0.06)' },
  pop: { boxShadow: '0 16px 40px rgba(28, 28, 26, 0.18)' },
  float: { boxShadow: '0 4px 14px rgba(28, 28, 26, 0.12)' },
} satisfies Record<string, ViewStyle>;

/**
 * The design's three families, one name per weight. Each face is loaded on
 * its own (see app/_layout.tsx), so a style names the face and sets no
 * fontWeight: on Android a weight next to a custom family can fall back to the
 * system font.
 */
export const fonts = {
  // Fira Sans Extra Condensed: headings and big numbers.
  display: 'FiraSansExtraCondensed_700Bold',
  displaySemi: 'FiraSansExtraCondensed_600SemiBold',
  // IBM Plex Sans: everything else.
  body: 'IBMPlexSans_400Regular',
  bodyMedium: 'IBMPlexSans_500Medium',
  bodySemi: 'IBMPlexSans_600SemiBold',
  bodyBold: 'IBMPlexSans_700Bold',
  // IBM Plex Mono: labels, captions, codes.
  mono: 'IBMPlexMono_500Medium',
  monoSemi: 'IBMPlexMono_600SemiBold',
} as const;

// The gutter of every screen.
export const GUTTER = 16;

/**
 * Text presets, the native counterparts of the type classes in
 * components/ui/ui.module.scss. Plain objects rather than a StyleSheet, so a
 * screen can spread one and override a field.
 *
 * Display lines get a little more height than on the web: at a line height of
 * 1, Android clips the tops of capitals such as Й and Ї.
 */
export const type = {
  eyebrow: {
    fontFamily: fonts.monoSemi,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.accentDeep,
  },
  monoLabel: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.textSubtle,
  },
  pageTitle: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
    color: colors.ink,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 31,
    color: colors.ink,
  },
  lead: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 26,
    color: colors.textMuted,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 23,
    color: colors.ink2,
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.ink2,
  },
  help: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSubtle,
  },
  caption: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.bpDim,
  },
} satisfies Record<string, TextStyle>;
