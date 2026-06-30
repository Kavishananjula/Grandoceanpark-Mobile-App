/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const C = {
  bg: "#FFF8F0",
  card: "#FFFFFF",
  cardBorder: "#F0E6D8",
  surface: "#FFF3E6",
  primary: "#1b2b3a",
  accent: "#C8832A",
  gold: "#D4901E",
  goldLight: "#F5C842",
  text: "#1b2b3a",
  textSub: "#6B5B45",
  textFaint: "#B8A898",
  border: "#EDE0CE",
  delivery: "#D4901E",
  dinein: "#2A8A68",
  takeaway: "#B5463A",
} as const;

export const ORDER_TYPE_THEME = {
  delivery: {
    color: "#D4901E",
    light: "#FFF3D6",
    gradient: ["#F5B03A", "#D4901E"],
  },
  dinein: {
    color: "#2A8A68",
    light: "#E8F7EF",
    gradient: ["#33A67E", "#2A8A68"],
  },
  takeaway: {
    color: "#B5463A",
    light: "#FDEBE8",
    gradient: ["#C95C51", "#B5463A"],
  },
} as const;
