import type React from "react";

export type CrosshairId =
  | "classic_cross"
  | "pinpoint_dot"
  | "tactical_ring"
  | "apex_chevron"
  | "cyber_brackets";

export interface CrosshairRenderProps {
  readonly color: string;
  readonly bloom: number;
  readonly isAiming: boolean;
  readonly isWideCone: boolean;
  readonly size?: number;
}

export interface CrosshairPreset {
  readonly id: CrosshairId;
  readonly name: string;
  readonly tag: string;
  readonly Component: React.FC<CrosshairRenderProps>;
}

export const CROSSHAIR_COLORS = [
  { id: "teal", label: "Teal", hex: "#2DD4BF" },
  { id: "green", label: "Neon", hex: "#39FF14" },
  { id: "coral", label: "Coral", hex: "#FF4655" },
  { id: "cyan", label: "Cyan", hex: "#22D3EE" },
  { id: "white", label: "White", hex: "#FFFFFF" },
] as const;

export const DEFAULT_CROSSHAIR_ID: CrosshairId = "classic_cross";
export const DEFAULT_CROSSHAIR_COLOR = "#2DD4BF";
