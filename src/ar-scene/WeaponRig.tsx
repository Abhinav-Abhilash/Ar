import React, { useEffect, useRef } from "react";
import {
  ViroBox,
  ViroGameLoop,
  ViroMaterials,
  ViroNode,
  ViroOmniLight,
  ViroSphere,
} from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";
import { isFullScreenScope, WeaponId, WEAPONS } from "../game-core/weapons";
import {
  StylizedWeaponModel,
  WEAPON_GEOMETRY_META,
} from "./WeaponModels";

ViroMaterials.createMaterials({
  muzzleBurstTealMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#2DD4BF",
    lightingModel: "Constant",
    alpha: 0.94,
  },
  muzzleBurstCoralMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
    alpha: 0.94,
  },
  muzzleBurstAmberMat: {
    diffuseColor: "#F59E0B",
    emissionColor: "#F59E0B",
    lightingModel: "Constant",
    alpha: 0.94,
  },
});

export interface WeaponRigProps {
  readonly weaponId: WeaponId;
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly fireSequence: number;
  readonly adsZoomOffset: number;
}

const HIP_POS: readonly [number, number, number] = [0.14, -0.15, -0.37];
const HIP_ROT: readonly [number, number, number] = [1.5, 4.5, -2.0];

const RELOAD_OFFSET_POS: readonly [number, number, number] = [0.025, -0.085, -0.02];
const RELOAD_OFFSET_ROT: readonly [number, number, number] = [-26, 18, 30];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getMuzzleMaterialName(muzzleColor: string): string {
  switch (muzzleColor.toUpperCase()) {
    case "#FF4655":
      return "muzzleBurstCoralMat";
    case "#F59E0B":
      return "muzzleBurstAmberMat";
    default:
      return "muzzleBurstTealMat";
  }
}

export const WeaponRig: React.FC<WeaponRigProps> = ({
  weaponId,
  isAiming,
  isReloading,
  fireSequence,
  adsZoomOffset,
}) => {
  const rigRef = useRef<ViroNode | null>(null);
  const flashNodeRef = useRef<ViroNode | null>(null);
  const flashLightRef = useRef<ViroOmniLight | null>(null);

  const lastFireSeqRef = useRef(fireSequence);
  const lastWeaponIdRef = useRef<WeaponId>(weaponId);
  const adsProgressRef = useRef(isAiming ? 1 : 0);
  const reloadProgressRef = useRef(isReloading ? 1 : 0);
  const equipOffsetRef = useRef(1);
  const recoilZRef = useRef(0);
  const recoilPitchRef = useRef(0);
  const flashTimerRef = useRef(0);
  const flashActiveRef = useRef(false);

  const spec = WEAPONS[weaponId];
  const geoMeta = WEAPON_GEOMETRY_META[weaponId];
  const hideForScope = isAiming && isFullScreenScope(spec.scopeType);
  const muzzleMat = getMuzzleMaterialName(spec.muzzleColor);

  useEffect(() => {
    if (weaponId !== lastWeaponIdRef.current) {
      lastWeaponIdRef.current = weaponId;
      equipOffsetRef.current = 1;
      recoilZRef.current = 0;
      recoilPitchRef.current = 0;
    }
  }, [weaponId]);

  useEffect(() => {
    if (fireSequence > lastFireSeqRef.current) {
      lastFireSeqRef.current = fireSequence;
      const kickScale = Math.min(1.65, Math.max(0.55, spec.recoilKickY / 14));
      recoilZRef.current = 0.032 * kickScale;
      recoilPitchRef.current = 5.4 * kickScale;
      flashTimerRef.current = 0.06;
      if (!flashActiveRef.current) {
        flashActiveRef.current = true;
        flashNodeRef.current?.setNativeProps({ visible: !hideForScope });
        flashLightRef.current?.setNativeProps({ intensity: 950 });
      }
    }
  }, [fireSequence, hideForScope, spec.recoilKickY]);

  const handleUpdate = ({ dt }: ViroGameLoopUpdateEvent) => {
    const clampedDt = Math.min(dt, 0.05);
    const adsBlend = 1 - Math.exp(-17 * clampedDt);
    const reloadBlend = 1 - Math.exp(-11 * clampedDt);
    const equipDecay = Math.exp(-13 * clampedDt);
    const recoilDecay = Math.exp(-24 * clampedDt);

    const targetAds = isAiming && !isReloading ? 1 : 0;
    const targetReload = isReloading ? 1 : 0;

    adsProgressRef.current = lerp(adsProgressRef.current, targetAds, adsBlend);
    reloadProgressRef.current = lerp(
      reloadProgressRef.current,
      targetReload,
      reloadBlend
    );
    equipOffsetRef.current *= equipDecay;
    if (equipOffsetRef.current < 0.002) {
      equipOffsetRef.current = 0;
    }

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
    const equip = equipOffsetRef.current;

    const adsPosX = 0.0;
    const adsPosY = -geoMeta.sightHeightY;
    const adsPosZ = -0.37 + adsZoomOffset;

    const baseX = lerp(HIP_POS[0], adsPosX, ads);
    const baseY = lerp(HIP_POS[1], adsPosY, ads);
    const baseZ = lerp(HIP_POS[2], adsPosZ, ads);

    const posX = baseX + RELOAD_OFFSET_POS[0] * reload;
    const posY =
      baseY + RELOAD_OFFSET_POS[1] * reload - equip * 0.13;
    const posZ =
      baseZ +
      RELOAD_OFFSET_POS[2] * reload +
      recoilZRef.current +
      equip * 0.05;

    const rotX =
      lerp(HIP_ROT[0], 0, ads) +
      RELOAD_OFFSET_ROT[0] * reload +
      recoilPitchRef.current -
      equip * 22;
    const rotY = lerp(HIP_ROT[1], 0, ads) + RELOAD_OFFSET_ROT[1] * reload;
    const rotZ = lerp(HIP_ROT[2], 0, ads) + RELOAD_OFFSET_ROT[2] * reload;

    rigRef.current?.setNativeProps({
      position: [posX, posY, posZ],
      rotation: [rotX, rotY, rotZ],
    });
  };

  return (
    <ViroNode
      ref={rigRef}
      position={[HIP_POS[0], HIP_POS[1], HIP_POS[2]]}
      rotation={[HIP_ROT[0], HIP_ROT[1], HIP_ROT[2]]}
      visible={!hideForScope}
    >
      <ViroGameLoop onUpdate={handleUpdate} />

      <StylizedWeaponModel weaponId={weaponId} />

      {/* Stylized Geometric Star/Chevron Muzzle Flash Burst (60ms pop) */}
      <ViroNode
        ref={flashNodeRef}
        position={[
          geoMeta.muzzlePosition[0],
          geoMeta.muzzlePosition[1],
          geoMeta.muzzlePosition[2],
        ]}
        visible={false}
      >
        <ViroSphere
          radius={0.024}
          widthSegmentCount={6}
          heightSegmentCount={6}
          materials={[muzzleMat]}
        />
        <ViroBox
          position={[0, 0, -0.015]}
          width={0.11}
          height={0.012}
          length={0.012}
          materials={[muzzleMat]}
        />
        <ViroBox
          position={[0, 0, -0.015]}
          width={0.012}
          height={0.11}
          length={0.012}
          materials={[muzzleMat]}
        />
        <ViroBox
          position={[0, 0, -0.02]}
          rotation={[0, 0, 45]}
          width={0.075}
          height={0.01}
          length={0.01}
          materials={[muzzleMat]}
        />
        <ViroBox
          position={[0, 0, -0.02]}
          rotation={[0, 0, -45]}
          width={0.075}
          height={0.01}
          length={0.01}
          materials={[muzzleMat]}
        />
      </ViroNode>

      <ViroOmniLight
        ref={flashLightRef}
        position={[
          geoMeta.muzzlePosition[0],
          geoMeta.muzzlePosition[1] + 0.02,
          geoMeta.muzzlePosition[2] - 0.02,
        ]}
        color={spec.muzzleColor}
        intensity={0}
        attenuationStartDistance={0.1}
        attenuationEndDistance={1.8}
      />
    </ViroNode>
  );
};
