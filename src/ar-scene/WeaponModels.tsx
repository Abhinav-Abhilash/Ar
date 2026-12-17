import React, { useEffect, useRef, useState } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  Viro3DObject,
  ViroBox,
  ViroGameLoopUtils,
  ViroMaterials,
  ViroNode,
  ViroSphere,
} from "@reactvision/react-viro";
import type { WeaponId } from "../game-core/weapons";

ViroMaterials.createMaterials({
  valSlateMat: {
    diffuseColor: "#1C222B",
    lightingModel: "PBR",
    roughness: 0.68,
    metalness: 0.16,
  },
  valDarkSlateMat: {
    diffuseColor: "#11161D",
    lightingModel: "PBR",
    roughness: 0.78,
    metalness: 0.12,
  },
  valOffWhiteMat: {
    diffuseColor: "#E2E8F0",
    lightingModel: "PBR",
    roughness: 0.52,
    metalness: 0.1,
  },
  valSilverMat: {
    diffuseColor: "#D4DCE4",
    lightingModel: "PBR",
    roughness: 0.32,
    metalness: 0.68,
  },
  valTimberMat: {
    diffuseColor: "#C97338",
    lightingModel: "PBR",
    roughness: 0.62,
    metalness: 0.05,
  },
  valAwmTealMat: {
    diffuseColor: "#245B55",
    lightingModel: "PBR",
    roughness: 0.56,
    metalness: 0.14,
  },
  valCoralMat: {
    diffuseColor: "#FF4655",
    lightingModel: "PBR",
    roughness: 0.5,
    metalness: 0.15,
  },
  valAmberMat: {
    diffuseColor: "#F59E0B",
    lightingModel: "PBR",
    roughness: 0.42,
    metalness: 0.35,
  },
  valTealGlowMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#2DD4BF",
    lightingModel: "Constant",
  },
  valCoralGlowMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
  },
  valAmberGlowMat: {
    diffuseColor: "#F59E0B",
    emissionColor: "#F59E0B",
    lightingModel: "Constant",
  },
  valOpticGlassMat: {
    diffuseColor: "#17323B",
    lightingModel: "Constant",
    alpha: 0.24,
  },
});

export type WeaponAnimationClip =
  | "idle"
  | "fire"
  | "reload"
  | "equip"
  | "empty_lock";

/**
 * `.glb` model overrides (`assets/models/<weaponId>.glb`) for all 13 weapons.
 * Procedural models remain intact below as an automatic runtime fallback.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
export const WEAPON_GLB_OVERRIDES: Partial<Record<WeaponId, ImageSourcePropType>> =
  {
    glock18: require("../../assets/models/glock18.glb"),
    desertEagle: require("../../assets/models/desertEagle.glb"),
    usps: require("../../assets/models/usps.glb"),
    p90: require("../../assets/models/p90.glb"),
    mp5sd: require("../../assets/models/mp5sd.glb"),
    spas12: require("../../assets/models/spas12.glb"),
    aa12: require("../../assets/models/aa12.glb"),
    famas: require("../../assets/models/famas.glb"),
    m4a1s: require("../../assets/models/m4a1s.glb"),
    ak47: require("../../assets/models/ak47.glb"),
    kar98k: require("../../assets/models/kar98k.glb"),
    awm: require("../../assets/models/awm.glb"),
    m249: require("../../assets/models/m249.glb"),
  };
/* eslint-enable @typescript-eslint/no-require-imports */

export const WEAPON_GLB_MAP = WEAPON_GLB_OVERRIDES;

export interface WeaponGeometryMeta {
  readonly muzzlePosition: readonly [number, number, number];
  /** Sight Y offset from weapon root so ADS centers the sight at (0, 0). */
  readonly sightHeightY: number;
  /** Offset of the slide/bolt-lock indicator when magAmmo === 0. */
  readonly slideLockPosition: readonly [number, number, number];
}

export const WEAPON_GEOMETRY_META: Record<WeaponId, WeaponGeometryMeta> = {
  glock18: {
    muzzlePosition: [0, 0.018, -0.21],
    sightHeightY: 0.038,
    slideLockPosition: [0, 0.022, 0.035],
  },
  desertEagle: {
    muzzlePosition: [0, 0.022, -0.27],
    sightHeightY: 0.044,
    slideLockPosition: [0, 0.026, 0.04],
  },
  usps: {
    muzzlePosition: [0, 0.018, -0.32],
    sightHeightY: 0.038,
    slideLockPosition: [0, 0.022, 0.04],
  },
  p90: {
    muzzlePosition: [0, 0.012, -0.34],
    sightHeightY: 0.072,
    slideLockPosition: [0.02, 0.02, 0.02],
  },
  mp5sd: {
    muzzlePosition: [0, 0.014, -0.39],
    sightHeightY: 0.068,
    slideLockPosition: [0.018, 0.024, -0.02],
  },
  spas12: {
    muzzlePosition: [0, 0.02, -0.49],
    sightHeightY: 0.056,
    slideLockPosition: [0.022, 0.016, 0.01],
  },
  aa12: {
    muzzlePosition: [0, 0.018, -0.45],
    sightHeightY: 0.076,
    slideLockPosition: [0.026, 0.022, 0.01],
  },
  famas: {
    muzzlePosition: [0, 0.014, -0.45],
    sightHeightY: 0.095,
    slideLockPosition: [0.02, 0.018, 0.02],
  },
  m4a1s: {
    muzzlePosition: [0, 0.016, -0.49],
    sightHeightY: 0.072,
    slideLockPosition: [0.02, 0.022, 0.02],
  },
  ak47: {
    muzzlePosition: [0, 0.016, -0.48],
    sightHeightY: 0.074,
    slideLockPosition: [0.022, 0.02, 0.01],
  },
  kar98k: {
    muzzlePosition: [0, 0.018, -0.56],
    sightHeightY: 0.068,
    slideLockPosition: [0.022, 0.024, 0.04],
  },
  awm: {
    muzzlePosition: [0, 0.022, -0.62],
    sightHeightY: 0.074,
    slideLockPosition: [0.024, 0.026, 0.05],
  },
  m249: {
    muzzlePosition: [0, 0.018, -0.52],
    sightHeightY: 0.08,
    slideLockPosition: [0.028, 0.026, 0.01],
  },
};

const Glock18Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    {/* Slide shifts back cleanly when locked empty */}
    <ViroBox
      position={[0, 0.018, isEmpty ? -0.02 : -0.05]}
      width={0.038}
      height={0.034}
      length={0.22}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.02, isEmpty ? -0.02 : -0.05]}
      width={0.041}
      height={0.006}
      length={0.18}
      materials={[isEmpty ? "valCoralGlowMat" : "valTealGlowMat"]}
    />
    <ViroBox
      position={[0, -0.005, -0.04]}
      width={0.034}
      height={0.018}
      length={0.19}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.055, 0.025]}
      rotation={[-18, 0, 0]}
      width={0.032}
      height={0.095}
      length={0.044}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.105, 0.042]}
      rotation={[-18, 0, 0]}
      width={0.024}
      height={0.06}
      length={0.032}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.04, 0.02]}
      width={0.028}
      height={0.018}
      length={0.036}
      materials={["valDarkSlateMat"]}
    />
    <ViroSphere
      position={[0, 0.038, 0.01]}
      radius={0.0022}
      materials={["valTealGlowMat"]}
    />
  </ViroNode>
);

const DesertEagleModel: React.FC<{ readonly isEmpty: boolean }> = ({
  isEmpty,
}) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.022, isEmpty ? -0.045 : -0.08]}
      width={0.048}
      height={0.044}
      length={0.28}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, -0.004, -0.14]}
      width={0.04}
      height={0.022}
      length={0.16}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.024, isEmpty ? -0.03 : -0.06]}
      width={0.051}
      height={0.006}
      length={0.21}
      materials={[isEmpty ? "valCoralGlowMat" : "valAmberGlowMat"]}
    />
    <ViroBox
      position={[0, -0.058, 0.02]}
      rotation={[-16, 0, 0]}
      width={0.04}
      height={0.105}
      length={0.054}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[-0.012, 0.046, 0.04]}
      width={0.008}
      height={0.012}
      length={0.014}
      materials={["valAmberGlowMat"]}
    />
    <ViroBox
      position={[0.012, 0.046, 0.04]}
      width={0.008}
      height={0.012}
      length={0.014}
      materials={["valAmberGlowMat"]}
    />
    <ViroBox
      position={[0, 0.048, -0.2]}
      width={0.007}
      height={0.014}
      length={0.014}
      materials={["valAmberGlowMat"]}
    />
  </ViroNode>
);

const UspsModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.018, isEmpty ? -0.01 : -0.04]}
      width={0.036}
      height={0.032}
      length={0.21}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.036, isEmpty ? -0.01 : -0.04]}
      width={0.032}
      height={0.006}
      length={0.19}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.018, -0.22]}
      width={0.034}
      height={0.034}
      length={0.17}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.018, -0.27]}
      width={0.036}
      height={0.036}
      length={0.012}
      materials={[isEmpty ? "valCoralGlowMat" : "valTealGlowMat"]}
    />
    <ViroBox
      position={[0, -0.052, 0.03]}
      rotation={[-17, 0, 0]}
      width={0.032}
      height={0.095}
      length={0.044}
      materials={["valDarkSlateMat"]}
    />
    <ViroSphere
      position={[-0.01, 0.04, 0.045]}
      radius={0.0022}
      materials={["valTealGlowMat"]}
    />
    <ViroSphere
      position={[0.01, 0.04, 0.045]}
      radius={0.0022}
      materials={["valTealGlowMat"]}
    />
    <ViroSphere
      position={[0, 0.041, -0.13]}
      radius={0.0022}
      materials={["valTealGlowMat"]}
    />
  </ViroNode>
);

const P90Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.004, 0.02]}
      width={0.05}
      height={0.072}
      length={0.38}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.012, -0.14]}
      width={0.052}
      height={0.048}
      length={0.14}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.046, -0.01]}
      width={0.044}
      height={0.024}
      length={0.28}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.048, -0.01]}
      width={0.047}
      height={0.006}
      length={0.25}
      materials={[isEmpty ? "valCoralGlowMat" : "valTealGlowMat"]}
    />
    <ViroBox
      position={[0, 0.012, -0.28]}
      width={0.024}
      height={0.024}
      length={0.1}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.072, -0.04]}
      width={0.038}
      height={0.03}
      length={0.044}
      materials={["valOpticGlassMat"]}
    />
    <ViroBox
      position={[-0.02, 0.072, -0.04]}
      width={0.005}
      height={0.032}
      length={0.044}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0.02, 0.072, -0.04]}
      width={0.005}
      height={0.032}
      length={0.044}
      materials={["valDarkSlateMat"]}
    />
    <ViroSphere
      position={[0, 0.072, -0.04]}
      radius={0.002}
      materials={["valTealGlowMat"]}
    />
  </ViroNode>
);

const Mp5sdModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.012, 0.01]}
      width={0.044}
      height={0.056}
      length={0.25}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.014, -0.24]}
      width={0.046}
      height={0.046}
      length={0.24}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.014, -0.18]}
      width={0.049}
      height={0.049}
      length={0.02}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.014, -0.26]}
      width={0.049}
      height={0.049}
      length={0.02}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, -0.055, -0.06]}
      rotation={[14, 0, 0]}
      width={0.026}
      height={0.08}
      length={0.036}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.105, -0.04]}
      rotation={[26, 0, 0]}
      width={0.026}
      height={0.055}
      length={0.034}
      materials={[isEmpty ? "valCoralMat" : "valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, -0.055, 0.09]}
      rotation={[-18, 0, 0]}
      width={0.032}
      height={0.09}
      length={0.042}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.068, -0.01]}
      width={0.04}
      height={0.036}
      length={0.05}
      materials={["valOpticGlassMat"]}
    />
    <ViroBox
      position={[0, 0.088, -0.01]}
      width={0.044}
      height={0.006}
      length={0.05}
      materials={["valOffWhiteMat"]}
    />
    <ViroSphere
      position={[0, 0.068, -0.01]}
      radius={0.002}
      materials={["valTealGlowMat"]}
    />
  </ViroNode>
);

const Spas12Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.01, 0.02]}
      width={0.052}
      height={0.064}
      length={0.28}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.022, -0.28]}
      width={0.042}
      height={0.034}
      length={0.36}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.024, -0.28]}
      width={0.044}
      height={0.008}
      length={0.32}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.006, -0.24]}
      width={0.032}
      height={0.028}
      length={0.3}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.012, isEmpty ? -0.18 : -0.22]}
      width={0.052}
      height={0.038}
      length={0.14}
      materials={["valCoralMat"]}
    />
    <ViroBox
      position={[0, 0.052, 0.03]}
      width={0.034}
      height={0.012}
      length={0.28}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, -0.058, 0.11]}
      rotation={[-20, 0, 0]}
      width={0.036}
      height={0.095}
      length={0.046}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.056, 0.05]}
      width={0.028}
      height={0.022}
      length={0.016}
      materials={["valDarkSlateMat"]}
    />
    <ViroSphere
      position={[0, 0.056, 0.045]}
      radius={0.002}
      materials={["valCoralGlowMat"]}
    />
  </ViroNode>
);

const Aa12Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.016, -0.04]}
      width={0.062}
      height={0.072}
      length={0.44}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.01, -0.06]}
      width={0.065}
      height={0.034}
      length={0.36}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.018, -0.34]}
      width={0.03}
      height={0.03}
      length={0.18}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.075, -0.08]}
      width={0.115}
      height={0.11}
      length={0.08}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.075, -0.08]}
      width={0.12}
      height={0.05}
      length={0.05}
      materials={[isEmpty ? "valCoralGlowMat" : "valAmberGlowMat"]}
    />
    <ViroBox
      position={[0, -0.06, 0.09]}
      rotation={[-16, 0, 0]}
      width={0.038}
      height={0.095}
      length={0.048}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.076, -0.03]}
      width={0.048}
      height={0.032}
      length={0.048}
      materials={["valOpticGlassMat"]}
    />
    <ViroSphere
      position={[0, 0.076, -0.03]}
      radius={0.0024}
      materials={["valAmberGlowMat"]}
    />
  </ViroNode>
);

const FamasModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.008, 0.02]}
      width={0.046}
      height={0.064}
      length={0.4}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.01, -0.04]}
      width={0.048}
      height={0.022}
      length={0.28}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.056, -0.02]}
      width={0.032}
      height={0.024}
      length={0.28}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.042, -0.14]}
      width={0.03}
      height={0.028}
      length={0.03}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.042, 0.1]}
      width={0.03}
      height={0.028}
      length={0.03}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.014, -0.3]}
      width={0.02}
      height={0.02}
      length={0.26}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, -0.064, 0.12]}
      rotation={[8, 0, 0]}
      width={0.028}
      height={0.1}
      length={0.048}
      materials={[isEmpty ? "valCoralMat" : "valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.058, -0.04]}
      rotation={[-18, 0, 0]}
      width={0.032}
      height={0.09}
      length={0.042}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.095, -0.02]}
      width={0.036}
      height={0.036}
      length={0.11}
      materials={["valSlateMat"]}
    />
    <ViroSphere
      position={[0, 0.095, -0.02]}
      radius={0.0022}
      materials={["valTealGlowMat"]}
    />
  </ViroNode>
);

const M4a1sModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.01, 0.02]}
      width={0.044}
      height={0.058}
      length={0.28}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.018, 0.02]}
      width={0.046}
      height={0.016}
      length={0.22}
      materials={["valOffWhiteMat"]}
    />
    <ViroBox
      position={[0, 0.014, -0.2]}
      width={0.042}
      height={0.044}
      length={0.18}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.016, -0.37]}
      width={0.034}
      height={0.034}
      length={0.2}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.016, -0.43]}
      width={0.036}
      height={0.036}
      length={0.012}
      materials={[isEmpty ? "valCoralGlowMat" : "valTealGlowMat"]}
    />
    <ViroBox
      position={[0, -0.068, -0.04]}
      rotation={[8, 0, 0]}
      width={0.028}
      height={0.11}
      length={0.048}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, -0.056, 0.09]}
      rotation={[-18, 0, 0]}
      width={0.032}
      height={0.092}
      length={0.042}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.072, -0.02]}
      width={0.038}
      height={0.034}
      length={0.052}
      materials={["valOpticGlassMat"]}
    />
    <ViroBox
      position={[0, 0.09, -0.02]}
      width={0.042}
      height={0.006}
      length={0.052}
      materials={["valSlateMat"]}
    />
    <ViroSphere
      position={[0, 0.072, -0.02]}
      radius={0.002}
      materials={["valCoralGlowMat"]}
    />
  </ViroNode>
);

const Ak47Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.01, 0.02]}
      width={0.046}
      height={0.058}
      length={0.28}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, -0.004, 0.21]}
      rotation={[-6, 0, 0]}
      width={0.042}
      height={0.068}
      length={0.16}
      materials={["valTimberMat"]}
    />
    <ViroBox
      position={[0, 0.004, -0.19]}
      width={0.044}
      height={0.044}
      length={0.16}
      materials={["valTimberMat"]}
    />
    <ViroBox
      position={[0, 0.028, -0.18]}
      width={0.022}
      height={0.022}
      length={0.18}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.016, -0.35]}
      width={0.022}
      height={0.022}
      length={0.22}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, -0.055, -0.04]}
      rotation={[12, 0, 0]}
      width={0.028}
      height={0.075}
      length={0.05}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.115, -0.07]}
      rotation={[30, 0, 0]}
      width={0.028}
      height={0.075}
      length={0.048}
      materials={[isEmpty ? "valCoralMat" : "valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, -0.056, 0.09]}
      rotation={[-18, 0, 0]}
      width={0.032}
      height={0.092}
      length={0.042}
      materials={["valTimberMat"]}
    />
    <ViroBox
      position={[0, 0.05, -0.01]}
      width={0.028}
      height={0.016}
      length={0.05}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.074, -0.01]}
      width={0.036}
      height={0.032}
      length={0.046}
      materials={["valOpticGlassMat"]}
    />
    <ViroSphere
      position={[0, 0.074, -0.01]}
      radius={0.0022}
      materials={["valAmberGlowMat"]}
    />
  </ViroNode>
);

const Kar98kModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.0, -0.06]}
      width={0.038}
      height={0.048}
      length={0.54}
      materials={["valTimberMat"]}
    />
    <ViroBox
      position={[0, 0.018, -0.38]}
      width={0.02}
      height={0.02}
      length={0.34}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0.026, 0.022, isEmpty ? 0.07 : 0.04]}
      rotation={[0, 0, isEmpty ? -55 : -25]}
      width={0.034}
      height={0.01}
      length={0.014}
      materials={["valSilverMat"]}
    />
    <ViroSphere
      position={[0.042, isEmpty ? 0.03 : 0.014, isEmpty ? 0.07 : 0.04]}
      radius={0.01}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.068, -0.04]}
      width={0.03}
      height={0.03}
      length={0.22}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.068, -0.14]}
      width={0.036}
      height={0.036}
      length={0.04}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.068, -0.04]}
      width={0.033}
      height={0.005}
      length={0.14}
      materials={[isEmpty ? "valCoralGlowMat" : "valAmberGlowMat"]}
    />
  </ViroNode>
);

const AwmModel: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.004, -0.02]}
      width={0.05}
      height={0.062}
      length={0.44}
      materials={["valAwmTealMat"]}
    />
    <ViroBox
      position={[0, -0.055, 0.1]}
      rotation={[-15, 0, 0]}
      width={0.036}
      height={0.088}
      length={0.046}
      materials={["valAwmTealMat"]}
    />
    <ViroBox
      position={[0, 0.022, -0.4]}
      width={0.024}
      height={0.024}
      length={0.38}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.022, -0.58]}
      width={0.04}
      height={0.034}
      length={0.064}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.074, -0.06]}
      width={0.038}
      height={0.038}
      length={0.28}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.074, -0.19]}
      width={0.046}
      height={0.046}
      length={0.055}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.074, -0.16]}
      width={0.048}
      height={0.048}
      length={0.01}
      materials={[isEmpty ? "valCoralGlowMat" : "valTealGlowMat"]}
    />
  </ViroNode>
);

const M249Model: React.FC<{ readonly isEmpty: boolean }> = ({ isEmpty }) => (
  <ViroNode>
    <ViroBox
      position={[0, 0.016, 0.0]}
      width={0.066}
      height={0.076}
      length={0.34}
      materials={["valSlateMat"]}
    />
    <ViroBox
      position={[0, 0.02, -0.28]}
      width={0.048}
      height={0.046}
      length={0.26}
      materials={["valSilverMat"]}
    />
    <ViroBox
      position={[0, 0.018, -0.45]}
      width={0.024}
      height={0.024}
      length={0.14}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0.01, -0.072, -0.05]}
      width={0.098}
      height={0.095}
      length={0.12}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0.046, -0.015, -0.04]}
      width={0.024}
      height={0.038}
      length={0.095}
      materials={[isEmpty ? "valCoralMat" : "valAmberMat"]}
    />
    <ViroBox
      position={[0, -0.06, 0.11]}
      rotation={[-16, 0, 0]}
      width={0.036}
      height={0.095}
      length={0.046}
      materials={["valDarkSlateMat"]}
    />
    <ViroBox
      position={[0, 0.08, -0.02]}
      width={0.046}
      height={0.036}
      length={0.056}
      materials={["valOpticGlassMat"]}
    />
    <ViroBox
      position={[0, 0.099, -0.02]}
      width={0.05}
      height={0.006}
      length={0.056}
      materials={["valAmberGlowMat"]}
    />
    <ViroSphere
      position={[0, 0.08, -0.02]}
      radius={0.0022}
      materials={["valAmberGlowMat"]}
    />
  </ViroNode>
);

const PROCEDURAL_BUILDERS: Record<
  WeaponId,
  React.FC<{ readonly isEmpty: boolean }>
> = {
  glock18: Glock18Model,
  desertEagle: DesertEagleModel,
  usps: UspsModel,
  p90: P90Model,
  mp5sd: Mp5sdModel,
  spas12: Spas12Model,
  aa12: Aa12Model,
  famas: FamasModel,
  m4a1s: M4a1sModel,
  ak47: Ak47Model,
  kar98k: Kar98kModel,
  awm: AwmModel,
  m249: M249Model,
};

export const StylizedWeaponModel: React.FC<{
  readonly weaponId: WeaponId;
  readonly activeClip: WeaponAnimationClip;
  readonly isEmpty: boolean;
  readonly fireSequence?: number;
  readonly isReloading?: boolean;
  readonly fireDurationMs?: number;
  readonly reloadDurationMs?: number;
}> = ({
  weaponId,
  isEmpty,
  fireSequence = 0,
  isReloading = false,
  fireDurationMs = 90,
  reloadDurationMs = 1600,
}) => {
  const [failedWeaponId, setFailedWeaponId] = useState<WeaponId | null>(null);
  const glbRef = useRef<Viro3DObject | null>(null);
  const isLoadedRef = useRef(false);
  const lastWeaponRef = useRef<WeaponId>(weaponId);
  const lastFireSeqRef = useRef(fireSequence);
  const lastReloadingRef = useRef(isReloading);

  const glbSource =
    failedWeaponId === weaponId ? undefined : WEAPON_GLB_OVERRIDES[weaponId];

  useEffect(() => {
    if (lastWeaponRef.current !== weaponId) {
      lastWeaponRef.current = weaponId;
      isLoadedRef.current = false;
      lastReloadingRef.current = isReloading;
    }
  }, [isReloading, weaponId]);

  useEffect(() => {
    if (!glbSource) {
      lastReloadingRef.current = isReloading;
      return;
    }
    if (isReloading && !lastReloadingRef.current) {
      lastReloadingRef.current = true;
      if (isLoadedRef.current) {
        ViroGameLoopUtils.playAnimation(glbRef, "reload", {
          loop: false,
          duration: reloadDurationMs,
          ifRunning: "restart",
        });
      }
    } else if (!isReloading && lastReloadingRef.current) {
      lastReloadingRef.current = false;
      if (isLoadedRef.current) {
        ViroGameLoopUtils.stopAnimation(glbRef, { mode: "reset" });
      }
    }
  }, [glbSource, isReloading, reloadDurationMs]);

  useEffect(() => {
    if (fireSequence > lastFireSeqRef.current) {
      lastFireSeqRef.current = fireSequence;
      if (glbSource && !isReloading && isLoadedRef.current) {
        ViroGameLoopUtils.playAnimation(glbRef, "fire", {
          loop: false,
          duration: fireDurationMs,
          ifRunning: "restart",
        });
      }
    }
  }, [fireDurationMs, fireSequence, glbSource, isReloading]);

  if (glbSource) {
    return (
      <Viro3DObject
        ref={glbRef}
        key={`glb-${weaponId}`}
        type="GLB"
        source={glbSource}
        position={[0, 0, 0]}
        scale={[1, 1, 1]}
        onLoadEnd={() => {
          isLoadedRef.current = true;
          if (lastReloadingRef.current) {
            ViroGameLoopUtils.playAnimation(glbRef, "reload", {
              loop: false,
              duration: reloadDurationMs,
              ifRunning: "restart",
            });
          }
        }}
        onError={() => {
          setFailedWeaponId(weaponId);
        }}
      />
    );
  }

  const Builder = PROCEDURAL_BUILDERS[weaponId];
  const lockPos = WEAPON_GEOMETRY_META[weaponId].slideLockPosition;

  return (
    <ViroNode>
      <Builder isEmpty={isEmpty} />
      {/* Physical slide-lock / empty chamber glow indicator at 0 rounds */}
      {isEmpty && (
        <ViroBox
          position={[lockPos[0], lockPos[1], lockPos[2]]}
          width={0.012}
          height={0.012}
          length={0.044}
          materials={["valCoralGlowMat"]}
        />
      )}
    </ViroNode>
  );
};
