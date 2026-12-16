import { Platform } from "react-native";

export const TACTICAL_COLORS = {
  glassBg: "rgba(5, 5, 5, 0.72)",
  glassBgStrong: "rgba(5, 5, 5, 0.88)",
  glassBorder: "rgba(255, 255, 255, 0.16)",
  glassBorderActive: "rgba(255, 255, 255, 0.45)",
  textPrimary: "#F5F7FA",
  textMuted: "rgba(245, 247, 250, 0.62)",
  crimson: "#FF243A",
  crimsonGlow: "rgba(255, 36, 58, 0.32)",
  amber: "#FFB020",
  emerald: "#2BE38A",
  white: "#FFFFFF",
} as const;

export const MONO_FONT = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});
