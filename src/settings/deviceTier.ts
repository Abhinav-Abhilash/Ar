import { PixelRatio, Platform } from "react-native";

export type PrecisionTier = "auto" | "ultra" | "balanced" | "lite";

export type ConcretePrecisionTier = "ultra" | "balanced" | "lite";

export interface ResolvedTierSettings {
  requestedTier: PrecisionTier;
  resolvedTier: ConcretePrecisionTier;
  occlusionMode: "depthBased" | "disabled";
  depthEnabled: boolean;
  worldMeshEnabled: boolean;
  enableDepthCoverCheck: boolean;
  detectorMaxFps: number;
  label: string;
}

const TIER_CONFIGS: Record<
  ConcretePrecisionTier,
  Omit<ResolvedTierSettings, "requestedTier" | "resolvedTier">
> = {
  ultra: {
    occlusionMode: "depthBased",
    depthEnabled: true,
    worldMeshEnabled: true,
    enableDepthCoverCheck: true,
    detectorMaxFps: 12,
    label: "ULTRA (Depth + Mesh)",
  },
  balanced: {
    occlusionMode: "depthBased",
    depthEnabled: true,
    worldMeshEnabled: false,
    enableDepthCoverCheck: true,
    detectorMaxFps: 8,
    label: "BALANCED (Mid-Range)",
  },
  lite: {
    occlusionMode: "disabled",
    depthEnabled: false,
    worldMeshEnabled: false,
    enableDepthCoverCheck: false,
    detectorMaxFps: 5,
    label: "LITE (Older Phones)",
  },
};

export function inferAutoConcreteTier(isDepthReady: boolean): ConcretePrecisionTier {
  if (!isDepthReady) {
    // Before hardware depth is confirmed, use balanced depth-enabled probing on high-DPI devices
    // and lite on very low-density/older devices.
    const density = PixelRatio.get();
    if (Platform.OS === "android" && density < 2) {
      return "lite";
    }
    return "balanced";
  }

  const density = PixelRatio.get();
  if (Platform.OS === "ios" || density >= 3) {
    return "ultra";
  }
  return "balanced";
}

export function resolveDeviceTier(
  tier: PrecisionTier,
  isDepthReady: boolean
): ResolvedTierSettings {
  const resolvedTier: ConcretePrecisionTier =
    tier === "auto" ? inferAutoConcreteTier(isDepthReady) : tier;

  const base = TIER_CONFIGS[resolvedTier];
  const depthActive = base.depthEnabled && isDepthReady;

  return {
    requestedTier: tier,
    resolvedTier,
    occlusionMode: base.occlusionMode,
    depthEnabled: base.depthEnabled,
    worldMeshEnabled: base.worldMeshEnabled && depthActive,
    enableDepthCoverCheck: base.enableDepthCoverCheck && depthActive,
    detectorMaxFps: base.detectorMaxFps,
    label:
      tier === "auto"
        ? `AUTO -> ${resolvedTier.toUpperCase()}`
        : base.label,
  };
}
