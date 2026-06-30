// ═══════════════════════════════════════════════════════════════
//  ISURU EATS — MASTER DESIGN TOKEN SYSTEM
// ═══════════════════════════════════════════════════════════════

// ─── MASTER COLOR PALETTE ────────────────────────────────────
export const COLORS = {
  // Orange Gradient System (Brand Identity)
  orange: {
    50:  '#FFF5F0',
    100: '#FFE8D9',
    200: '#FFCBA3',
    300: '#FFAE6D',
    400: '#FF9347',  // Primary brand orange
    500: '#FF7A3C',  // Core brand color
    600: '#E66A2E',
    700: '#CC5A20',
    800: '#B34A12',
    900: '#993A04',
  },

  // Navy Gradient System (Trust & Stability)
  navy: {
    50:  '#F0F4F8',
    100: '#D9E2EC',
    200: '#BCCCDC',
    300: '#9FB3C8',
    400: '#829AB1',
    500: '#1A2F4F',  // Primary navy
    600: '#152640',
    700: '#0F1D30',
    800: '#0A1420',
    900: '#050B10',
  },

  // Accent Colors
  accent: {
    red:    '#FF4444',
    green:  '#00C853',
    yellow: '#FFD700',
    purple: '#9C27B0',
    teal:   '#00BCD4',
  },

  // Semantic Colors
  success: '#4CAF50',
  warning: '#FFC107',
  error:   '#F44336',
  info:    '#2196F3',

  // Neutral Grays
  gray: {
    50:  '#FAFAFA',
    100: '#F5F5F5',
    200: '#EEEEEE',
    300: '#E0E0E0',
    400: '#BDBDBD',
    500: '#9E9E9E',
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: '#212121',
  },

  // Background System
  background: {
    primary:   '#FFFFFF',
    secondary: '#F8F9FA',
    tertiary:  '#F0F2F5',
    dark:      '#1A1A1A',
    overlay:   'rgba(0,0,0,0.5)',
  },

  // Text System
  text: {
    primary:   '#212121',
    secondary: '#616161',
    tertiary:  '#9E9E9E',
    inverse:   '#FFFFFF',
    link:      '#FF7A3C',
  },

  // Category Colors
  categories: {
    rice:     '#FFA726',
    noodles:  '#FFEE58',
    curry:    '#EF5350',
    seafood:  '#29B6F6',
    desserts: '#EC407A',
    drinks:   '#26A69A',
    burgers:  '#8D6E63',
    pizza:    '#FF7043',
  },
};

// ─── GRADIENTS ───────────────────────────────────────────────
export const GRADIENTS = {
  brand:      ['#FF9347', '#FF7A3C', '#FF6B2B'] as const,
  brandDark:  ['#1A2F4F', '#152640', '#0F1D30'] as const,
  sunset:     ['#FF7043', '#FF5722', '#E64A19'] as const,
  ocean:      ['#00BCD4', '#0097A7', '#00838F'] as const,
  forest:     ['#66BB6A', '#43A047', '#2E7D32'] as const,
  royal:      ['#7C4DFF', '#651FFF', '#6200EA'] as const,
  midnight:   ['#1A237E', '#0D1B2A', '#000000'] as const,
  glassLight: ['rgba(255,255,255,0.25)', 'rgba(255,255,255,0.1)'] as const,
  glassDark:  ['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.1)'] as const,
  header:     ['#FF9347', '#FF7A3C', '#FF6B2B'] as const,
  navyBtn:    ['#1A2F4F', '#2D4A6A'] as const,
  orangeBtn:  ['#FF7A3C', '#E66A2E'] as const,
};

// ─── SPACING ─────────────────────────────────────────────────
export const SPACING = {
  xs:    4,
  sm:    8,
  md:    12,
  lg:    16,
  xl:    20,
  xxl:   24,
  xxxl:  32,
  huge:  48,
};

// ─── BORDER RADIUS ───────────────────────────────────────────
export const BORDER_RADIUS = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  xxl:  24,
  full: 9999,
};

// ─── SHADOWS ─────────────────────────────────────────────────
export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 12,
  },
  orange: {
    shadowColor: '#FF7A3C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  navy: {
    shadowColor: '#1A2F4F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 10,
  },
};

// ─── TYPOGRAPHY ──────────────────────────────────────────────
export const TYPOGRAPHY = {
  h1: {
    fontSize: 32,
    fontWeight: '900' as const,
    letterSpacing: -1,
    lineHeight: 40,
  },
  h2: {
    fontSize: 24,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
    lineHeight: 32,
  },
  h3: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  bodyBold: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 24,
  },
  caption: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  small: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },
  tiny: {
    fontSize: 11,
    fontWeight: '600' as const,
    lineHeight: 14,
  },
};

// ─── ANIMATION TIMING ────────────────────────────────────────
export const TIMING = {
  instant:  0,
  fast:     150,
  normal:   300,
  slow:     500,
  verySlow: 800,
};

// ─── SPRING CONFIGS ──────────────────────────────────────────
export const SPRING = {
  gentle:  { damping: 20, stiffness: 90 },
  bouncy:  { damping: 10, stiffness: 100 },
  snappy:  { damping: 30, stiffness: 300 },
  smooth:  { damping: 25, stiffness: 120 },
};

// ─── DARK MODE ───────────────────────────────────────────────
export const DARK_THEME = {
  background: {
    primary:   '#0D0D0D',
    secondary: '#1A1A1A',
    tertiary:  '#242424',
  },
  surface: {
    card:        '#1E1E1E',
    cardElevated:'#2A2A2A',
    glass:       'rgba(255, 255, 255, 0.08)',
  },
  text: {
    primary:   '#FFFFFF',
    secondary: '#B0B0B0',
    tertiary:  '#707070',
  },
  accent: {
    orange:     '#FF8C42',
    orangeGlow: 'rgba(255, 140, 66, 0.3)',
  },
};
