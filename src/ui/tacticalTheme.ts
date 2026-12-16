import { Platform } from "react-native";

export const TACTICAL_COLORS = {
  glassBg: "rgba(11, 16, 22, 0.82)",
  glassBgStrong: "rgba(11, 16, 22, 0.94)",
  glassCard: "rgba(28, 34, 43, 0.72)",
  glassBorder: "rgba(226, 232, 240, 0.16)",
  glassBorderActive: "rgba(45, 212, 191, 0.72)",
  textPrimary: "#E2E8F0",
  textMuted: "rgba(226, 232, 240, 0.62)",
  teal: "#2DD4BF",
  tealGlow: "rgba(45, 212, 191, 0.22)",
  coral: "#FF4655",
  crimson: "#FF4655",
  crimsonGlow: "rgba(255, 70, 85, 0.28)",
  amber: "#F59E0B",
  emerald: "#2DD4BF",
  white: "#FFFFFF",
} as const;

export const MONO_FONT = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});
