// Route B (marketing/brand/ui-ruta-b.md): still dark for night use, with
// ivory instead of pure white and warm greys.
export const colors = {
  background: "#0F0F0D",
  surface: "#1A1916",
  surfaceLight: "#24221E",
  border: "#33302A",
  accent: "#F1EBDD",
  accentDark: "#D9D2C3",
  text: "#F1EBDD",
  textSecondary: "#BDB7AA",
  textMuted: "#9A9488",
  // 18px+ or decorative only
  textDim: "#7A756B",
  // decorative only
  textDimmer: "#4A463F",
  textFade: "rgba(241,235,221,0.18)",
  error: "#ef4444",
  success: "#22c55e",
  // Light (ivory) screens: paywall, questions, spark card
  paper: "#F1EBDD",
  ink: "#0F0F0D",
  inkSecondary: "#4C4942",
  rule: "#0F0F0D",
} as const;

// Instrument Serif for titles (never bold or all caps), Instrument Sans for
// text and buttons. Loaded in app/_layout.tsx; set fontFamily instead of
// fontWeight with these.
export const type = {
  serif: "InstrumentSerif",
  serifItalic: "InstrumentSerif-Italic",
  sans: "InstrumentSans",
  sansMedium: "InstrumentSans-Medium",
  sansSemi: "InstrumentSans-SemiBold",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 4,
  md: 8,
  lg: 12,
  full: 9999,
} as const;

export const fonts = {
  caption: 12,
  small: 14,
  body: 16,
  title: 24,
  hero: 40,
} as const;

// Max width of single-column content (feed, party posts). On wide screens such
// as the unfolded iPhone Duo, content is centered instead of stretched.
export const layout = {
  contentMaxWidth: 600,
} as const;
