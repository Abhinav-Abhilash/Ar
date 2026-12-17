import { ApexChevron } from "./ApexChevron";
import { ClassicCross } from "./ClassicCross";
import { CyberBrackets } from "./CyberBrackets";
import { PinpointDot } from "./PinpointDot";
import { TacticalRing } from "./TacticalRing";
import type { CrosshairId, CrosshairPreset } from "./types";

export * from "./types";

export const CROSSHAIR_PRESETS: readonly CrosshairPreset[] = [
  { id: "classic_cross", name: "Classic", tag: "ALL-ROUND", Component: ClassicCross },
  { id: "pinpoint_dot", name: "Pinpoint", tag: "PRECISION", Component: PinpointDot },
  { id: "tactical_ring", name: "Halo Ring", tag: "CQB / SMG", Component: TacticalRing },
  { id: "apex_chevron", name: "Chevron", tag: "MARKSMAN", Component: ApexChevron },
  { id: "cyber_brackets", name: "Brackets", tag: "TACTICAL", Component: CyberBrackets },
];

export function getCrosshairPreset(id: CrosshairId): CrosshairPreset {
  return CROSSHAIR_PRESETS.find((p) => p.id === id) ?? CROSSHAIR_PRESETS[0];
}
