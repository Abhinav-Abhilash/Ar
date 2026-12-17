import React, { useEffect, useRef, useState } from "react";
import {
  Viro3DObject,
  ViroBox,
  ViroGameLoop,
  ViroMaterials,
  ViroNode,
  ViroOmniLight,
  ViroParticleEmitter,
  ViroSphere,
} from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";
import {
  getFireIntervalMs,
  isFullScreenScope,
  WeaponId,
  WEAPONS,
} from "../game-core/weapons";
import { HAND_POSES } from "./handPoses";
import {
  StylizedWeaponModel,
  WEAPON_GEOMETRY_META,
  WeaponAnimationClip,
} from "./WeaponModels";

/* eslint-disable @typescript-eslint/no-require-imports */
const SPARK_IMAGE = require("../../assets/images/spark.png");
const HAND_RIGHT_GLB = require("../../assets/models/hand_right.glb");
const HAND_LEFT_RIFLE_GLB = require("../../assets/models/hand_left_rifle.glb");
const HAND_LEFT_PISTOL_GLB = require("../../assets/models/hand_left_pistol.glb");
/* eslint-enable @typescript-eslint/no-require-imports */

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
  readonly isEmpty: boolean;
  readonly fireSequence: number;
  readonly adsZoomOffset: number;
  /** Optional hip-fire position override `[x, y, z]` relative to AR camera. */
  readonly hipPosition?: readonly [number, number, number];
}

/**
 * First-person hip-fire placement relative to the AR camera (`[x, y, z]` in meters).
 * Easily tunable here so gloved left/right hands stay clearly framed in view.
 */
export const HIP_POS: readonly [number, number, number] = [0.09, -0.11, -0.42];
export const HIP_ROT: readonly [number, number, number] = [1.5, 4.5, -2.0];

const RELOAD_OFFSET_POS: readonly [number, number, number] = [0.025, -0.085, -0.02];
const RELOAD_OFFSET_ROT: readonly [number, number, number] = [-26, 18, 30];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Envelope synced with GLB magazine release/re-insert timing (frames 6..16..28..40 / 54). */
function getReloadHandEnvelope(progress01: number): number {
  if (progress01 < 0.09) {
    return 0;
  }
  if (progress01 < 0.28) {
    return smoothstep01((progress01 - 0.09) / 0.19);
  }
  if (progress01 < 0.52) {
    return 1;
  }
  if (progress01 < 0.74) {
    return 1 - smoothstep01((progress01 - 0.52) / 0.22);
  }
  return 0;
}

function getReloadLeftHandDelta(weaponId: WeaponId): readonly [number, number, number] {
  switch (weaponId) {
    case "glock18":
    case "usps":
    case "desertEagle":
      return [0, -0.14, 0.045];
    case "p90":
      return [0, -0.08, 0.04];
    case "spas12":
    case "aa12":
      return [0, -0.11, 0.045];
    default:
      return [0, -0.17, 0.045];
  }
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
  isEmpty,
  fireSequence,
  adsZoomOffset,
  hipPosition = HIP_POS,
}) => {
  const rigRef = useRef<ViroNode | null>(null);
  const leftHandNodeRef = useRef<ViroNode | null>(null);
  const flashNodeRef = useRef<ViroNode | null>(null);
  const flashLightRef = useRef<ViroOmniLight | null>(null);
  const energyPulseRef = useRef<ViroBox | null>(null);

  const [emitterActive, setEmitterActive] = useState(false);
  const [transientClip, setTransientClip] = useState<"equip" | "fire" | null>(
    "equip"
  );

  const lastFireSeqRef = useRef(fireSequence);
  const lastWeaponIdRef = useRef<WeaponId>(weaponId);
  const adsProgressRef = useRef(isAiming ? 1 : 0);
  const reloadProgressRef = useRef(isReloading ? 1 : 0);
  const reloadElapsedMsRef = useRef(0);
  const leftHandEnvelopeRef = useRef(0);
  const equipOffsetRef = useRef(1);
  const recoilZRef = useRef(0);
  const recoilPitchRef = useRef(0);
  const flashTimerRef = useRef(0);
  const energyPulseTimerRef = useRef(0);
  const flashActiveRef = useRef(false);
  const energyPulseActiveRef = useRef(false);

  const spec = WEAPONS[weaponId];
  const geoMeta = WEAPON_GEOMETRY_META[weaponId];
  const handPose = HAND_POSES[weaponId];
  const leftHandSource =
    handPose.leftModel === "pistol"
      ? HAND_LEFT_PISTOL_GLB
      : HAND_LEFT_RIFLE_GLB;
  const hideForScope =
    isAiming && !isReloading && isFullScreenScope(spec.scopeType);
  const fireAnimDurationMs = Math.max(
    55,
    Math.min(480, Math.round(getFireIntervalMs(spec) * 0.85))
  );
  const muzzleMat = getMuzzleMaterialName(spec.muzzleColor);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTransientClip((prev) => (prev === "equip" ? null : prev));
    }, 260);
    return () => clearTimeout(timer);
  }, [weaponId]);

  useEffect(() => {
    if (weaponId !== lastWeaponIdRef.current) {
      lastWeaponIdRef.current = weaponId;
      equipOffsetRef.current = 1;
      reloadElapsedMsRef.current = 0;
      leftHandEnvelopeRef.current = 0;
      recoilZRef.current = 0;
      recoilPitchRef.current = 0;
      setTransientClip("equip");
    }
  }, [weaponId]);

  useEffect(() => {
    if (!isReloading) {
      reloadElapsedMsRef.current = 0;
    }
  }, [isReloading]);

  useEffect(() => {
    if (fireSequence > lastFireSeqRef.current) {
      lastFireSeqRef.current = fireSequence;
      const kickScale = Math.min(1.65, Math.max(0.55, spec.recoilKickY / 14));
      recoilZRef.current = 0.032 * kickScale;
      recoilPitchRef.current = 5.4 * kickScale;
      // Exact 50ms muzzle flash + omni-light splash
      flashTimerRef.current = 0.05;
      energyPulseTimerRef.current = 0.085;

      if (!flashActiveRef.current) {
        flashActiveRef.current = true;
        flashNodeRef.current?.setNativeProps({ visible: !hideForScope });
        flashLightRef.current?.setNativeProps({ intensity: 1100 });
      }
      if (!energyPulseActiveRef.current) {
        energyPulseActiveRef.current = true;
        energyPulseRef.current?.setNativeProps({ visible: !hideForScope });
      }

      setEmitterActive(true);
      setTransientClip("fire");
      const burstTimer = setTimeout(() => {
        setEmitterActive(false);
        setTransientClip((prev) => (prev === "fire" ? null : prev));
      }, 130);

      return () => clearTimeout(burstTimer);
    }
    return undefined;
  }, [fireSequence, hideForScope, spec.recoilKickY]);

  const activeClip: WeaponAnimationClip = isReloading
    ? "reload"
    : transientClip ?? (isEmpty ? "empty_lock" : "idle");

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

    if (energyPulseTimerRef.current > 0) {
      energyPulseTimerRef.current = Math.max(
        0,
        energyPulseTimerRef.current - clampedDt
      );
      if (energyPulseTimerRef.current === 0 && energyPulseActiveRef.current) {
        energyPulseActiveRef.current = false;
        energyPulseRef.current?.setNativeProps({ visible: false });
      }
    }

    const ads = adsProgressRef.current;
    const reload = reloadProgressRef.current;
    const equip = equipOffsetRef.current;

    const adsPosX = 0.0;
    const adsPosY = -geoMeta.sightHeightY;
    const adsPosZ = -0.37 + adsZoomOffset;

    const baseX = lerp(hipPosition[0], adsPosX, ads);
    const baseY = lerp(hipPosition[1], adsPosY, ads);
    const baseZ = lerp(hipPosition[2], adsPosZ, ads);

    const posX = baseX + RELOAD_OFFSET_POS[0] * reload;
    const posY = baseY + RELOAD_OFFSET_POS[1] * reload - equip * 0.13;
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

    // Move left hand down and back with the magazine during reload so it never floats detached
    if (isReloading) {
      reloadElapsedMsRef.current = Math.min(
        spec.reloadMs,
        reloadElapsedMsRef.current + clampedDt * 1000
      );
      const tReload = reloadElapsedMsRef.current / Math.max(400, spec.reloadMs);
      leftHandEnvelopeRef.current = getReloadHandEnvelope(tReload);
    } else {
      leftHandEnvelopeRef.current *= Math.exp(-16 * clampedDt);
      if (leftHandEnvelopeRef.current < 0.002) {
        leftHandEnvelopeRef.current = 0;
      }
    }

    const magDrop = leftHandEnvelopeRef.current;
    const [dx, dy, dz] = getReloadLeftHandDelta(weaponId);
    leftHandNodeRef.current?.setNativeProps({
      position: [
        handPose.left[0] + dx * magDrop,
        handPose.left[1] + dy * magDrop,
        handPose.left[2] + dz * magDrop,
      ],
      rotation: [16 * magDrop, 0, -10 * magDrop],
    });
  };

  return (
    <ViroNode
      ref={rigRef}
      position={[hipPosition[0], hipPosition[1], hipPosition[2]]}
      rotation={[HIP_ROT[0], HIP_ROT[1], HIP_ROT[2]]}
      visible={!hideForScope}
    >
      <ViroGameLoop onUpdate={handleUpdate} />

      <StylizedWeaponModel
        weaponId={weaponId}
        activeClip={activeClip}
        isEmpty={isEmpty}
        fireSequence={fireSequence}
        isReloading={isReloading}
        fireDurationMs={fireAnimDurationMs}
        reloadDurationMs={spec.reloadMs}
      />

      {/* First-Person Gloved Hands Positioned via HAND_POSES (Hidden in Full-Screen Scopes) */}
      <ViroNode visible={!hideForScope}>
        <Viro3DObject
          key="hand-right"
          type="GLB"
          source={HAND_RIGHT_GLB}
          position={[handPose.right[0], handPose.right[1], handPose.right[2]]}
          scale={[1, 1, 1]}
        />
        <ViroNode
          ref={leftHandNodeRef}
          position={[handPose.left[0], handPose.left[1], handPose.left[2]]}
          rotation={[0, 0, 0]}
        >
          <Viro3DObject
            key={`hand-left-${handPose.leftModel}`}
            type="GLB"
            source={leftHandSource}
            position={[0, 0, 0]}
            scale={[1, 1, 1]}
          />
        </ViroNode>
      </ViroNode>

      {/* Reactive Glowing Energy Pulse on Receiver During Fire */}
      <ViroBox
        ref={energyPulseRef}
        position={[0, 0.022, -0.02]}
        width={0.052}
        height={0.01}
        length={0.18}
        materials={[muzzleMat]}
        visible={false}
      />

      {/* Stylized Geometric Star/Chevron Muzzle Flash Burst (50ms pop) */}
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

      {/* Stylized Particle Emitter for Crisp Muzzle Sparks & Ejection Flashes */}
      <ViroParticleEmitter
        key={`muzzle-emitter-${weaponId}-${fireSequence}`}
        position={[
          geoMeta.muzzlePosition[0],
          geoMeta.muzzlePosition[1],
          geoMeta.muzzlePosition[2],
        ]}
        duration={120}
        loop={false}
        run={emitterActive && !hideForScope}
        fixedToEmitter={false}
        image={{
          source: SPARK_IMAGE,
          width: 0.024,
          height: 0.024,
        }}
        spawnBehavior={{
          emissionRatePerSecond: [0, 0],
          particleLifetime: [0.08, 0.14],
          maxParticles: 12,
          emissionBurst: [{ time: 0, min: 6, max: 10, cycles: 1 }],
        }}
        particleAppearance={{
          opacity: {
            initialRange: [1, 1],
            factor: "Time",
            interpolation: [{ interval: [0, 1], endValue: 0 }],
          },
          scale: {
            initialRange: [
              [0.8, 0.8, 0.8],
              [1.3, 1.3, 1.3],
            ],
            factor: "Time",
            interpolation: [{ interval: [0, 1], endValue: [0.1, 0.1, 0.1] }],
          },
        }}
        particlePhysics={{
          velocity: {
            initialRange: [
              [-0.7, 0.25, -2.2],
              [0.9, 1.0, -0.9],
            ],
          },
          acceleration: {
            initialRange: [
              [0, -3.5, 0],
              [0, -3.5, 0],
            ],
          },
        }}
      />

      {/* 50ms Barrel-Tip ViroOmniLight Splashing Muzzle Color */}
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
