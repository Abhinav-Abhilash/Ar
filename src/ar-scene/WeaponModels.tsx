import React from "react";
import type { ImageSourcePropType } from "react-native";
import {
  Viro3DObject,
  ViroBox,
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

/**
 * 1-line swap table: point any WeaponId to a `.glb` (`require("../../assets/models/ak47.glb")`)
 * to replace its stylized procedural rig with an authored 3D asset.
 */
export const WEAPON_GLB_OVERRIDES: Partial<Record<WeaponId, ImageSourcePropType>> =
  {};

export interface WeaponGeometryMeta {
  readonly muzzlePosition: readonly [number, number, number];
  /** Sight Y offset from weapon root so ADS centers the sight at (0, 0). */
  readonly sightHeightY: number;
}

export const WEAPON_GEOMETRY_META: Record<WeaponId, WeaponGeometryMeta> = {
  glock18: { muzzlePosition: [0, 0.018, -0.21], sightHeightY: 0.038 },
  desertEagle: { muzzlePosition: [0, 0.022, -0.27], sightHeightY: 0.044 },
  usps: { muzzlePosition: [0, 0.018, -0.32], sightHeightY: 0.038 },
  p90: { muzzlePosition: [0, 0.012, -0.34], sightHeightY: 0.072 },
  mp5sd: { muzzlePosition: [0, 0.014, -0.39], sightHeightY: 0.068 },
  spas12: { muzzlePosition: [0, 0.02, -0.49], sightHeightY: 0.056 },
  aa12: { muzzlePosition: [0, 0.018, -0.45], sightHeightY: 0.076 },
  famas: { muzzlePosition: [0, 0.014, -0.45], sightHeightY: 0.095 },
  m4a1s: { muzzlePosition: [0, 0.016, -0.49], sightHeightY: 0.072 },
  ak47: { muzzlePosition: [0, 0.016, -0.48], sightHeightY: 0.074 },
  kar98k: { muzzlePosition: [0, 0.018, -0.56], sightHeightY: 0.068 },
  awm: { muzzlePosition: [0, 0.022, -0.62], sightHeightY: 0.074 },
  m249: { muzzlePosition: [0, 0.018, -0.52], sightHeightY: 0.08 },
};

const Glock18Model: React.FC = () => (
  <ViroNode>
    {/* Chunky stylized boxy slide */}
    <ViroBox position={[0, 0.018, -0.05]} width={0.038} height={0.034} length={0.22} materials={["valSlateMat"]} />
    {/* Cyan emissive side stripe */}
    <ViroBox position={[0, 0.02, -0.05]} width={0.041} height={0.006} length={0.18} materials={["valTealGlowMat"]} />
    {/* Frame + trigger guard */}
    <ViroBox position={[0, -0.005, -0.04]} width={0.034} height={0.018} length={0.19} materials={["valDarkSlateMat"]} />
    {/* Angled grip + extended stick mag */}
    <ViroBox position={[0, -0.055, 0.025]} rotation={[-18, 0, 0]} width={0.032} height={0.095} length={0.044} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, -0.105, 0.042]} rotation={[-18, 0, 0]} width={0.024} height={0.06} length={0.032} materials={["valOffWhiteMat"]} />
    {/* Micro Dot Optic */}
    <ViroBox position={[0, 0.04, 0.02]} width={0.028} height={0.018} length={0.036} materials={["valDarkSlateMat"]} />
    <ViroSphere position={[0, 0.038, 0.01]} radius={0.0022} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const DesertEagleModel: React.FC = () => (
  <ViroNode>
    {/* Oversized chunky silver barrel & slide */}
    <ViroBox position={[0, 0.022, -0.08]} width={0.048} height={0.044} length={0.28} materials={["valSilverMat"]} />
    {/* Heavy triangular under-lug */}
    <ViroBox position={[0, -0.004, -0.14]} width={0.04} height={0.022} length={0.16} materials={["valSlateMat"]} />
    {/* Amber racing stripe */}
    <ViroBox position={[0, 0.024, -0.06]} width={0.051} height={0.006} length={0.21} materials={["valAmberGlowMat"]} />
    {/* Thick grip */}
    <ViroBox position={[0, -0.058, 0.02]} rotation={[-16, 0, 0]} width={0.04} height={0.105} length={0.054} materials={["valDarkSlateMat"]} />
    {/* High-Vis Amber Iron Sights */}
    <ViroBox position={[-0.012, 0.046, 0.04]} width={0.008} height={0.012} length={0.014} materials={["valAmberGlowMat"]} />
    <ViroBox position={[0.012, 0.046, 0.04]} width={0.008} height={0.012} length={0.014} materials={["valAmberGlowMat"]} />
    <ViroBox position={[0, 0.048, -0.2]} width={0.007} height={0.014} length={0.014} materials={["valAmberGlowMat"]} />
  </ViroNode>
);

const UspsModel: React.FC = () => (
  <ViroNode>
    {/* Sleek two-tone slide */}
    <ViroBox position={[0, 0.018, -0.04]} width={0.036} height={0.032} length={0.21} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.036, -0.04]} width={0.032} height={0.006} length={0.19} materials={["valOffWhiteMat"]} />
    {/* Cylindrical tactical suppressor */}
    <ViroBox position={[0, 0.018, -0.22]} width={0.034} height={0.034} length={0.17} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.018, -0.27]} width={0.036} height={0.036} length={0.012} materials={["valTealGlowMat"]} />
    {/* Grip */}
    <ViroBox position={[0, -0.052, 0.03]} rotation={[-17, 0, 0]} width={0.032} height={0.095} length={0.044} materials={["valDarkSlateMat"]} />
    {/* Tritium green-teal iron sights */}
    <ViroSphere position={[-0.01, 0.04, 0.045]} radius={0.0022} materials={["valTealGlowMat"]} />
    <ViroSphere position={[0.01, 0.04, 0.045]} radius={0.0022} materials={["valTealGlowMat"]} />
    <ViroSphere position={[0, 0.041, -0.13]} radius={0.0022} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const P90Model: React.FC = () => (
  <ViroNode>
    {/* Futuristic thumbhole bullpup body */}
    <ViroBox position={[0, 0.004, 0.02]} width={0.05} height={0.072} length={0.38} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.012, -0.14]} width={0.052} height={0.048} length={0.14} materials={["valOffWhiteMat"]} />
    {/* Horizontal top magazine block */}
    <ViroBox position={[0, 0.046, -0.01]} width={0.044} height={0.024} length={0.28} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.048, -0.01]} width={0.047} height={0.006} length={0.25} materials={["valTealGlowMat"]} />
    {/* Barrel snout */}
    <ViroBox position={[0, 0.012, -0.28]} width={0.024} height={0.024} length={0.1} materials={["valSilverMat"]} />
    {/* Open Reflex Sight */}
    <ViroBox position={[0, 0.072, -0.04]} width={0.038} height={0.03} length={0.044} materials={["valOpticGlassMat"]} />
    <ViroBox position={[-0.02, 0.072, -0.04]} width={0.005} height={0.032} length={0.044} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0.02, 0.072, -0.04]} width={0.005} height={0.032} length={0.044} materials={["valDarkSlateMat"]} />
    <ViroSphere position={[0, 0.072, -0.04]} radius={0.002} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const Mp5sdModel: React.FC = () => (
  <ViroNode>
    {/* Compact slate receiver */}
    <ViroBox position={[0, 0.012, 0.01]} width={0.044} height={0.056} length={0.25} materials={["valSlateMat"]} />
    {/* Chunky ribbed suppressor */}
    <ViroBox position={[0, 0.014, -0.24]} width={0.046} height={0.046} length={0.24} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.014, -0.18]} width={0.049} height={0.049} length={0.02} materials={["valSilverMat"]} />
    <ViroBox position={[0, 0.014, -0.26]} width={0.049} height={0.049} length={0.02} materials={["valSilverMat"]} />
    {/* Curved magazine */}
    <ViroBox position={[0, -0.055, -0.06]} rotation={[14, 0, 0]} width={0.026} height={0.08} length={0.036} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, -0.105, -0.04]} rotation={[26, 0, 0]} width={0.026} height={0.055} length={0.034} materials={["valOffWhiteMat"]} />
    {/* Pistol grip */}
    <ViroBox position={[0, -0.055, 0.09]} rotation={[-18, 0, 0]} width={0.032} height={0.09} length={0.042} materials={["valDarkSlateMat"]} />
    {/* Square Holo Sight */}
    <ViroBox position={[0, 0.068, -0.01]} width={0.04} height={0.036} length={0.05} materials={["valOpticGlassMat"]} />
    <ViroBox position={[0, 0.088, -0.01]} width={0.044} height={0.006} length={0.05} materials={["valOffWhiteMat"]} />
    <ViroSphere position={[0, 0.068, -0.01]} radius={0.002} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const Spas12Model: React.FC = () => (
  <ViroNode>
    {/* Heavy receiver */}
    <ViroBox position={[0, 0.01, 0.02]} width={0.052} height={0.064} length={0.28} materials={["valSlateMat"]} />
    {/* Perforated barrel shroud */}
    <ViroBox position={[0, 0.022, -0.28]} width={0.042} height={0.034} length={0.36} materials={["valSilverMat"]} />
    <ViroBox position={[0, 0.024, -0.28]} width={0.044} height={0.008} length={0.32} materials={["valDarkSlateMat"]} />
    {/* Under-barrel tube */}
    <ViroBox position={[0, -0.006, -0.24]} width={0.032} height={0.028} length={0.3} materials={["valDarkSlateMat"]} />
    {/* Bright Coral Pump Handle */}
    <ViroBox position={[0, -0.012, -0.22]} width={0.052} height={0.038} length={0.14} materials={["valCoralMat"]} />
    {/* Top Folding Stock Arm */}
    <ViroBox position={[0, 0.052, 0.03]} width={0.034} height={0.012} length={0.28} materials={["valSilverMat"]} />
    {/* Grip */}
    <ViroBox position={[0, -0.058, 0.11]} rotation={[-20, 0, 0]} width={0.036} height={0.095} length={0.046} materials={["valDarkSlateMat"]} />
    {/* Ghost Ring Sight */}
    <ViroBox position={[0, 0.056, 0.05]} width={0.028} height={0.022} length={0.016} materials={["valDarkSlateMat"]} />
    <ViroSphere position={[0, 0.056, 0.045]} radius={0.002} materials={["valCoralGlowMat"]} />
  </ViroNode>
);

const Aa12Model: React.FC = () => (
  <ViroNode>
    {/* Wide chunky body */}
    <ViroBox position={[0, 0.016, -0.04]} width={0.062} height={0.072} length={0.44} materials={["valOffWhiteMat"]} />
    <ViroBox position={[0, 0.01, -0.06]} width={0.065} height={0.034} length={0.36} materials={["valSlateMat"]} />
    {/* Barrel */}
    <ViroBox position={[0, 0.018, -0.34]} width={0.03} height={0.03} length={0.18} materials={["valDarkSlateMat"]} />
    {/* Oversized Drum Mag Underneath */}
    <ViroBox position={[0, -0.075, -0.08]} width={0.115} height={0.11} length={0.08} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, -0.075, -0.08]} width={0.12} height={0.05} length={0.05} materials={["valAmberGlowMat"]} />
    {/* Grip */}
    <ViroBox position={[0, -0.06, 0.09]} rotation={[-16, 0, 0]} width={0.038} height={0.095} length={0.048} materials={["valDarkSlateMat"]} />
    {/* Wide Reflex Sight */}
    <ViroBox position={[0, 0.076, -0.03]} width={0.048} height={0.032} length={0.048} materials={["valOpticGlassMat"]} />
    <ViroSphere position={[0, 0.076, -0.03]} radius={0.0024} materials={["valAmberGlowMat"]} />
  </ViroNode>
);

const FamasModel: React.FC = () => (
  <ViroNode>
    {/* Bullpup main body */}
    <ViroBox position={[0, 0.008, 0.02]} width={0.046} height={0.064} length={0.4} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.01, -0.04]} width={0.048} height={0.022} length={0.28} materials={["valOffWhiteMat"]} />
    {/* Tall signature carry handle */}
    <ViroBox position={[0, 0.056, -0.02]} width={0.032} height={0.024} length={0.28} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.042, -0.14]} width={0.03} height={0.028} length={0.03} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.042, 0.1]} width={0.03} height={0.028} length={0.03} materials={["valSlateMat"]} />
    {/* Barrel */}
    <ViroBox position={[0, 0.014, -0.3]} width={0.02} height={0.02} length={0.26} materials={["valSilverMat"]} />
    {/* Bullpup Rear Magazine */}
    <ViroBox position={[0, -0.064, 0.12]} rotation={[8, 0, 0]} width={0.028} height={0.1} length={0.048} materials={["valDarkSlateMat"]} />
    {/* Grip */}
    <ViroBox position={[0, -0.058, -0.04]} rotation={[-18, 0, 0]} width={0.032} height={0.09} length={0.042} materials={["valDarkSlateMat"]} />
    {/* 2x ACOG Scope */}
    <ViroBox position={[0, 0.095, -0.02]} width={0.036} height={0.036} length={0.11} materials={["valSlateMat"]} />
    <ViroSphere position={[0, 0.095, -0.02]} radius={0.0022} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const M4a1sModel: React.FC = () => (
  <ViroNode>
    {/* Tactical receiver */}
    <ViroBox position={[0, 0.01, 0.02]} width={0.044} height={0.058} length={0.28} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.018, 0.02]} width={0.046} height={0.016} length={0.22} materials={["valOffWhiteMat"]} />
    {/* Quad-rail handguard */}
    <ViroBox position={[0, 0.014, -0.2]} width={0.042} height={0.044} length={0.18} materials={["valDarkSlateMat"]} />
    {/* Long suppressor with glowing teal ring */}
    <ViroBox position={[0, 0.016, -0.37]} width={0.034} height={0.034} length={0.2} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.016, -0.43]} width={0.036} height={0.036} length={0.012} materials={["valTealGlowMat"]} />
    {/* Straight mag + pistol grip */}
    <ViroBox position={[0, -0.068, -0.04]} rotation={[8, 0, 0]} width={0.028} height={0.11} length={0.048} materials={["valSlateMat"]} />
    <ViroBox position={[0, -0.056, 0.09]} rotation={[-18, 0, 0]} width={0.032} height={0.092} length={0.042} materials={["valDarkSlateMat"]} />
    {/* Red-Dot Holo */}
    <ViroBox position={[0, 0.072, -0.02]} width={0.038} height={0.034} length={0.052} materials={["valOpticGlassMat"]} />
    <ViroBox position={[0, 0.09, -0.02]} width={0.042} height={0.006} length={0.052} materials={["valSlateMat"]} />
    <ViroSphere position={[0, 0.072, -0.02]} radius={0.002} materials={["valCoralGlowMat"]} />
  </ViroNode>
);

const Ak47Model: React.FC = () => (
  <ViroNode>
    {/* Slate receiver */}
    <ViroBox position={[0, 0.01, 0.02]} width={0.046} height={0.058} length={0.28} materials={["valSlateMat"]} />
    {/* Stylized Warm Orange-Wood Stock & Handguard */}
    <ViroBox position={[0, -0.004, 0.21]} rotation={[-6, 0, 0]} width={0.042} height={0.068} length={0.16} materials={["valTimberMat"]} />
    <ViroBox position={[0, 0.004, -0.19]} width={0.044} height={0.044} length={0.16} materials={["valTimberMat"]} />
    {/* Gas tube & exposed barrel */}
    <ViroBox position={[0, 0.028, -0.18]} width={0.022} height={0.022} length={0.18} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.016, -0.35]} width={0.022} height={0.022} length={0.22} materials={["valSilverMat"]} />
    {/* Signature Curved Banana Mag */}
    <ViroBox position={[0, -0.055, -0.04]} rotation={[12, 0, 0]} width={0.028} height={0.075} length={0.05} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, -0.115, -0.07]} rotation={[30, 0, 0]} width={0.028} height={0.075} length={0.048} materials={["valDarkSlateMat"]} />
    {/* Wood grip */}
    <ViroBox position={[0, -0.056, 0.09]} rotation={[-18, 0, 0]} width={0.032} height={0.092} length={0.042} materials={["valTimberMat"]} />
    {/* Raised Red-Dot */}
    <ViroBox position={[0, 0.05, -0.01]} width={0.028} height={0.016} length={0.05} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.074, -0.01]} width={0.036} height={0.032} length={0.046} materials={["valOpticGlassMat"]} />
    <ViroSphere position={[0, 0.074, -0.01]} radius={0.0022} materials={["valAmberGlowMat"]} />
  </ViroNode>
);

const Kar98kModel: React.FC = () => (
  <ViroNode>
    {/* Slim caramel-wood rifle body */}
    <ViroBox position={[0, 0.0, -0.06]} width={0.038} height={0.048} length={0.54} materials={["valTimberMat"]} />
    {/* Classic long steel barrel */}
    <ViroBox position={[0, 0.018, -0.38]} width={0.02} height={0.02} length={0.34} materials={["valSilverMat"]} />
    {/* Bright metallic bolt handle */}
    <ViroBox position={[0.026, 0.022, 0.04]} rotation={[0, 0, -25]} width={0.034} height={0.01} length={0.014} materials={["valSilverMat"]} />
    <ViroSphere position={[0.042, 0.014, 0.04]} radius={0.01} materials={["valSilverMat"]} />
    {/* Sleek Marksman Scope */}
    <ViroBox position={[0, 0.068, -0.04]} width={0.03} height={0.03} length={0.22} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.068, -0.14]} width={0.036} height={0.036} length={0.04} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.068, -0.04]} width={0.033} height={0.005} length={0.14} materials={["valAmberGlowMat"]} />
  </ViroNode>
);

const AwmModel: React.FC = () => (
  <ViroNode>
    {/* Iconic bold teal-green thumbhole sniper stock */}
    <ViroBox position={[0, 0.004, -0.02]} width={0.05} height={0.062} length={0.44} materials={["valAwmTealMat"]} />
    <ViroBox position={[0, -0.055, 0.1]} rotation={[-15, 0, 0]} width={0.036} height={0.088} length={0.046} materials={["valAwmTealMat"]} />
    {/* Long heavy barrel + boxy muzzle brake */}
    <ViroBox position={[0, 0.022, -0.4]} width={0.024} height={0.024} length={0.38} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.022, -0.58]} width={0.04} height={0.034} length={0.064} materials={["valSilverMat"]} />
    {/* Large Ballistic Scope Tube */}
    <ViroBox position={[0, 0.074, -0.06]} width={0.038} height={0.038} length={0.28} materials={["valSlateMat"]} />
    <ViroBox position={[0, 0.074, -0.19]} width={0.046} height={0.046} length={0.055} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0, 0.074, -0.16]} width={0.048} height={0.048} length={0.01} materials={["valTealGlowMat"]} />
  </ViroNode>
);

const M249Model: React.FC = () => (
  <ViroNode>
    {/* Heavy boxy receiver */}
    <ViroBox position={[0, 0.016, 0.0]} width={0.066} height={0.076} length={0.34} materials={["valSlateMat"]} />
    {/* Vented barrel shroud */}
    <ViroBox position={[0, 0.02, -0.28]} width={0.048} height={0.046} length={0.26} materials={["valSilverMat"]} />
    <ViroBox position={[0, 0.018, -0.45]} width={0.024} height={0.024} length={0.14} materials={["valDarkSlateMat"]} />
    {/* Massive square under/side ammo box + amber shell-belt trim */}
    <ViroBox position={[0.01, -0.072, -0.05]} width={0.098} height={0.095} length={0.12} materials={["valDarkSlateMat"]} />
    <ViroBox position={[0.046, -0.015, -0.04]} width={0.024} height={0.038} length={0.095} materials={["valAmberMat"]} />
    {/* Grip */}
    <ViroBox position={[0, -0.06, 0.11]} rotation={[-16, 0, 0]} width={0.036} height={0.095} length={0.046} materials={["valDarkSlateMat"]} />
    {/* Wide Holo */}
    <ViroBox position={[0, 0.08, -0.02]} width={0.046} height={0.036} length={0.056} materials={["valOpticGlassMat"]} />
    <ViroBox position={[0, 0.099, -0.02]} width={0.05} height={0.006} length={0.056} materials={["valAmberGlowMat"]} />
    <ViroSphere position={[0, 0.08, -0.02]} radius={0.0022} materials={["valAmberGlowMat"]} />
  </ViroNode>
);

const PROCEDURAL_BUILDERS: Record<WeaponId, React.FC> = {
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

export const StylizedWeaponModel: React.FC<{ readonly weaponId: WeaponId }> = ({
  weaponId,
}) => {
  const glbSource = WEAPON_GLB_OVERRIDES[weaponId];
  if (glbSource) {
    return (
      <Viro3DObject
        type="GLB"
        source={glbSource}
        position={[0, 0, 0]}
        scale={[1, 1, 1]}
      />
    );
  }

  const Builder = PROCEDURAL_BUILDERS[weaponId];
  return <Builder />;
};
