import React, { useEffect, useRef } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  Viro3DObject,
  ViroBox,
  ViroGameLoop,
  ViroMaterials,
  ViroNode,
  ViroOmniLight,
  ViroSphere,
} from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";

ViroMaterials.createMaterials({
  weaponChassisMat: {
    diffuseColor: "#14161a",
    lightingModel: "PBR",
    roughness: 0.78,
    metalness: 0.18,
  },
  weaponMetalMat: {
    diffuseColor: "#242830",
    lightingModel: "PBR",
    roughness: 0.42,
    metalness: 0.74,
  },
  weaponAccentMat: {
    diffuseColor: "#323842",
    lightingModel: "PBR",
    roughness: 0.32,
    metalness: 0.85,
  },
  opticFrameMat: {
    diffuseColor: "#0e1014",
    lightingModel: "PBR",
    roughness: 0.52,
    metalness: 0.48,
  },
  opticGlassMat: {
    diffuseColor: "#14222b",
    lightingModel: "Constant",
    alpha: 0.22,
  },
  opticDotMat: {
    diffuseColor: "#ff1f3d",
    emissionColor: "#ff1f3d",
    lightingModel: "Constant",
  },
  muzzleFlashMat: {
    diffuseColor: "#ff5c6c",
    emissionColor: "#ff1e38",
    lightingModel: "Constant",
    alpha: 0.92,
  },
});

export interface WeaponRigProps {
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly fireSequence: number;
  readonly adsZoomOffset: number;
  /**
   * Optional GLB/GLTF/VRX asset (`require("../../assets/models/rifle.glb")`).
   * Swap this prop in later to replace the procedural rifle mesh in 1 line.
   */
  readonly modelSource?: ImageSourcePropType;
}

const HIP_POS: readonly [number, number, number] = [0.135, -0.145, -0.36];
const HIP_ROT: readonly [number, number, number] = [1.5, 4.0, -2.0];

const RELOAD_OFFSET_POS: readonly [number, number, number] = [0.02, -0.075, -0.02];
const RELOAD_OFFSET_ROT: readonly [number, number, number] = [-22, 16, 26];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const WeaponRig: React.FC<WeaponRigProps> = ({
  isAiming,
  isReloading,
  fireSequence,
  adsZoomOffset,
  modelSource,
}) => {
  const rigRef = useRef<ViroNode | null>(null);
  const flashNodeRef = useRef<ViroNode | null>(null);
  const flashLightRef = useRef<ViroOmniLight | null>(null);

  const lastFireSeqRef = useRef(fireSequence);
  const adsProgressRef = useRef(isAiming ? 1 : 0);
  const reloadProgressRef = useRef(isReloading ? 1 : 0);
  const recoilZRef = useRef(0);
  const recoilPitchRef = useRef(0);
  const flashTimerRef = useRef(0);
  const flashActiveRef = useRef(false);

  useEffect(() => {
    if (fireSequence > lastFireSeqRef.current) {
      lastFireSeqRef.current = fireSequence;
      recoilZRef.current = 0.032;
      recoilPitchRef.current = 4.8;
      flashTimerRef.current = 0.055;
      if (!flashActiveRef.current) {
        flashActiveRef.current = true;
        flashNodeRef.current?.setNativeProps({ visible: true });
        flashLightRef.current?.setNativeProps({ intensity: 950 });
      }
    }
  }, [fireSequence]);

  const handleUpdate = ({ dt }: ViroGameLoopUpdateEvent) => {
    const clampedDt = Math.min(dt, 0.05);
    const adsBlend = 1 - Math.exp(-16 * clampedDt);
    const reloadBlend = 1 - Math.exp(-10 * clampedDt);
    const recoilDecay = Math.exp(-22 * clampedDt);

    const targetAds = isAiming && !isReloading ? 1 : 0;
    const targetReload = isReloading ? 1 : 0;

    adsProgressRef.current = lerp(adsProgressRef.current, targetAds, adsBlend);
    reloadProgressRef.current = lerp(reloadProgressRef.current, targetReload, reloadBlend);

    recoilZRef.current *= recoilDecay;
    recoilPitchRef.current *= recoilDecay;

    if (flashTimerRef.current > 0) {
      flashTimerRef.current = Math.max(0, flashTimerRef.current - clampedDt);
      if (flashTimerRef.current === 0 && flashActiveRef.current) {
        flashActiveRef.current = false;
        flashNodeRef.current?.setNativeProps({ visible: false });
        flashLightRef.current?.setNativeProps({ intensity: 0 });
      }
    }

    const ads = adsProgressRef.current;
    const reload = reloadProgressRef.current;

    const adsPosX = 0.0;
    const adsPosY = -0.068;
    const adsPosZ = -0.36 + adsZoomOffset;

    const baseX = lerp(HIP_POS[0], adsPosX, ads);
    const baseY = lerp(HIP_POS[1], adsPosY, ads);
    const baseZ = lerp(HIP_POS[2], adsPosZ, ads);

    const posX = baseX + RELOAD_OFFSET_POS[0] * reload;
    const posY = baseY + RELOAD_OFFSET_POS[1] * reload;
    const posZ = baseZ + RELOAD_OFFSET_POS[2] * reload + recoilZRef.current;

    const rotX = lerp(HIP_ROT[0], 0, ads) + RELOAD_OFFSET_ROT[0] * reload + recoilPitchRef.current;
    const rotY = lerp(HIP_ROT[1], 0, ads) + RELOAD_OFFSET_ROT[1] * reload;
    const rotZ = lerp(HIP_ROT[2], 0, ads) + RELOAD_OFFSET_ROT[2] * reload;

    rigRef.current?.setNativeProps({
      position: [posX, posY, posZ],
      rotation: [rotX, rotY, rotZ],
    });
  };

  return (
    <ViroNode ref={rigRef} position={[HIP_POS[0], HIP_POS[1], HIP_POS[2]]} rotation={[HIP_ROT[0], HIP_ROT[1], HIP_ROT[2]]}>
      <ViroGameLoop onUpdate={handleUpdate} />

      {modelSource ? (
        <Viro3DObject
          type="GLB"
          source={modelSource}
          position={[0, 0, 0]}
          scale={[1, 1, 1]}
        />
      ) : (
        <ViroNode>
          {/* Upper & Lower Receiver */}
          <ViroBox
            position={[0, 0.008, 0.01]}
            width={0.044}
            height={0.056}
            length={0.28}
            materials={["weaponChassisMat"]}
          />
          {/* Top Picatinny Rail */}
          <ViroBox
            position={[0, 0.041, -0.02]}
            width={0.026}
            height={0.012}
            length={0.26}
            materials={["weaponAccentMat"]}
          />
          {/* Free-float Handguard */}
          <ViroBox
            position={[0, 0.012, -0.22]}
            width={0.042}
            height={0.044}
            length={0.19}
            materials={["weaponMetalMat"]}
          />
          {/* Heavy Fluted Barrel */}
          <ViroBox
            position={[0, 0.016, -0.35]}
            width={0.018}
            height={0.018}
            length={0.16}
            materials={["weaponAccentMat"]}
          />
          {/* Tactical Suppressor / Compensator */}
          <ViroBox
            position={[0, 0.016, -0.435]}
            width={0.028}
            height={0.028}
            length={0.055}
            materials={["weaponChassisMat"]}
          />
          {/* Pistol Grip */}
          <ViroBox
            position={[0, -0.055, 0.095]}
            rotation={[-18, 0, 0]}
            width={0.03}
            height={0.092}
            length={0.04}
            materials={["weaponChassisMat"]}
          />
          {/* Angled Magazine */}
          <ViroBox
            position={[0, -0.068, -0.04]}
            rotation={[10, 0, 0]}
            width={0.026}
            height={0.105}
            length={0.048}
            materials={["weaponMetalMat"]}
          />
          {/* Vertical Foregrip */}
          <ViroBox
            position={[0, -0.038, -0.22]}
            width={0.024}
            height={0.058}
            length={0.028}
            materials={["weaponChassisMat"]}
          />

          {/* Holographic Red-Dot Optic Housing (centered at y = +0.068 for ADS alignment) */}
          <ViroBox
            position={[0, 0.051, -0.02]}
            width={0.032}
            height={0.008}
            length={0.055}
            materials={["opticFrameMat"]}
          />
          <ViroBox
            position={[-0.018, 0.068, -0.02]}
            width={0.006}
            height={0.032}
            length={0.048}
            materials={["opticFrameMat"]}
          />
          <ViroBox
            position={[0.018, 0.068, -0.02]}
            width={0.006}
            height={0.032}
            length={0.048}
            materials={["opticFrameMat"]}
          />
          <ViroBox
            position={[0, 0.086, -0.02]}
            width={0.042}
            height={0.006}
            length={0.048}
            materials={["opticFrameMat"]}
          />
          {/* Optic Lens */}
          <ViroBox
            position={[0, 0.068, -0.03]}
            width={0.03}
            height={0.028}
            length={0.002}
            materials={["opticGlassMat"]}
          />
          {/* Glowing Crimson Holographic Red-Dot Reticle */}
          <ViroSphere
            position={[0, 0.068, -0.02]}
            radius={0.0018}
            widthSegmentCount={8}
            heightSegmentCount={8}
            materials={["opticDotMat"]}
          />
        </ViroNode>
      )}

      {/* Muzzle Flash Geometry + Dynamic OmniLight */}
      <ViroNode ref={flashNodeRef} position={[0, 0.016, -0.475]} visible={false}>
        <ViroSphere
          radius={0.028}
          widthSegmentCount={10}
          heightSegmentCount={10}
          materials={["muzzleFlashMat"]}
        />
        <ViroBox
          position={[0, 0, -0.015]}
          width={0.095}
          height={0.01}
          length={0.01}
          materials={["muzzleFlashMat"]}
        />
        <ViroBox
          position={[0, 0, -0.015]}
          width={0.01}
          height={0.095}
          length={0.01}
          materials={["muzzleFlashMat"]}
        />
      </ViroNode>
      <ViroOmniLight
        ref={flashLightRef}
        position={[0, 0.03, -0.48]}
        color="#ff3b52"
        intensity={0}
        attenuationStartDistance={0.1}
        attenuationEndDistance={1.6}
      />
    </ViroNode>
  );
};
