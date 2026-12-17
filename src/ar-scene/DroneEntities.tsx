import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ViroBox,
  ViroGameLoop,
  ViroMaterials,
  ViroNode,
  ViroOmniLight,
  ViroParticleEmitter,
  ViroSphere,
  ViroText,
} from "@reactvision/react-viro";
import type { Viro3DPoint } from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";
import {
  DRONE_SPECS,
  DroneArchetype,
  DronePerkSpec,
  EYE_CRIT_BASE_MULTIPLIER,
  getWaveArchetypes,
  pickTwoUpgradePerks,
} from "../game-core/droneWaves";
import {
  evaluateZoneDamage,
  HitZone,
  RangeBand,
  WeaponSpec,
} from "../game-core/weapons";

const SPARK_IMAGE = require("../../assets/images/spark.png");

ViroMaterials.createMaterials({
  droneHullSlateMat: {
    diffuseColor: "#1C222B",
    lightingModel: "PBR",
    roughness: 0.42,
    metalness: 0.38,
  },
  dronePlateWhiteMat: {
    diffuseColor: "#E2E8F0",
    lightingModel: "PBR",
    roughness: 0.35,
    metalness: 0.15,
  },
  droneTealArmourMat: {
    diffuseColor: "#245B55",
    lightingModel: "PBR",
    roughness: 0.38,
    metalness: 0.25,
  },
  droneAccentTealMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#2DD4BF",
    lightingModel: "Constant",
  },
  droneAccentCoralMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
  },
  droneAccentAmberMat: {
    diffuseColor: "#F59E0B",
    emissionColor: "#F59E0B",
    lightingModel: "Constant",
  },
  droneEyeGlowMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
  },
  droneHpBgMat: {
    diffuseColor: "#0B1016",
    lightingModel: "Constant",
    alpha: 0.85,
  },
  droneHpFillMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
  },
  droneBossHpFillMat: {
    diffuseColor: "#F59E0B",
    emissionColor: "#F59E0B",
    lightingModel: "Constant",
  },
  droneTelegraphMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
    alpha: 0.38,
  },
});

export interface CameraOrientationSnapshot {
  readonly position: Viro3DPoint;
  readonly forward: Viro3DPoint;
  readonly up: Viro3DPoint;
}

export interface OffScreenDroneIndicator {
  readonly id: string;
  readonly archetype: DroneArchetype;
  readonly angleRad: number;
  readonly isTelegraphing: boolean;
}

export type DroneShotOutcome =
  | {
      readonly kind: "drone";
      readonly droneId: string;
      readonly archetype: DroneArchetype;
      readonly zone: HitZone;
      readonly damage: number;
      readonly rangeBand: RangeBand;
      readonly destroyed: boolean;
      readonly hitPointScreen: { readonly x: number; readonly y: number };
      readonly worldPos: Viro3DPoint;
    }
  | {
      readonly kind: "mag_drop";
      readonly dropId: string;
      readonly hitPointScreen: { readonly x: number; readonly y: number };
      readonly worldPos: Viro3DPoint;
    }
  | {
      readonly kind: "upgrade_core";
      readonly perk: DronePerkSpec;
      readonly hitPointScreen: { readonly x: number; readonly y: number };
      readonly worldPos: Viro3DPoint;
    }
  | {
      readonly kind: "miss";
    };

export interface DroneWavesBridge {
  readonly shootAtReticle: (
    rx: number,
    ry: number,
    viewportWidth: number,
    viewportHeight: number,
    weapon: WeaponSpec,
    eyeCritMultiplier: number
  ) => DroneShotOutcome;
}

export interface DroneWaveHudState {
  readonly wave: number;
  readonly remaining: number;
  readonly total: number;
  readonly bossActive: boolean;
  readonly phase: "combat" | "upgrade_pick";
}

interface DroneRuntime {
  id: string;
  archetype: DroneArchetype;
  hp: number;
  maxHp: number;
  anchorOrigin: [number, number, number];
  theta: number;
  orbitDir: 1 | -1;
  phaseOffset: number;
  baseElevation: number;
  worldPos: [number, number, number];
  yawDeg: number;
  attackElapsedMs: number;
  isTelegraphing: boolean;
  flashUntilSimMs: number;
}

interface DroneViewModel {
  id: string;
  archetype: DroneArchetype;
  initialPos: Viro3DPoint;
  isTelegraphing: boolean;
  hpRatio: number;
}

interface MagDropViewModel {
  id: string;
  worldPos: [number, number, number];
  createdSimMs: number;
}

interface UpgradeCoreViewModel {
  id: string;
  perk: DronePerkSpec;
  worldPos: [number, number, number];
}

interface BurstEffect {
  id: string;
  worldPos: Viro3DPoint;
  color: string;
  isExplosion: boolean;
  expiresAtSimMs: number;
}

export interface DroneEntitiesProps {
  readonly active: boolean;
  readonly paused: boolean;
  readonly cameraTransformRef: React.MutableRefObject<CameraOrientationSnapshot>;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly onBridgeReady: (bridge: DroneWavesBridge | null) => void;
  readonly onWaveStateChange?: (state: DroneWaveHudState) => void;
  readonly onDroneHitOrKilled?: (
    destroyed: boolean,
    waveCleared: boolean,
    archetype: DroneArchetype
  ) => void;
  readonly onMagDropShot?: () => void;
  readonly onPerkShot?: (perk: DronePerkSpec) => void;
  readonly onIncomingDroneFire?: (
    damage: number,
    archetype: DroneArchetype
  ) => void;
  readonly onOffScreenIndicators?: (indicators: OffScreenDroneIndicator[]) => void;
}

const TAN_HALF_FOV_Y = 0.44;

function normalizeVec(v: readonly [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function crossVec(
  a: readonly [number, number, number],
  b: readonly [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dotVec(
  a: readonly [number, number, number],
  b: readonly [number, number, number]
): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function getCameraBasis(snapshot: CameraOrientationSnapshot) {
  const pos: [number, number, number] = [
    snapshot.position[0] ?? 0,
    snapshot.position[1] ?? 0,
    snapshot.position[2] ?? 0,
  ];
  const forward = normalizeVec([
    snapshot.forward[0] ?? 0,
    snapshot.forward[1] ?? 0,
    snapshot.forward[2] ?? -1,
  ]);
  const upInput: [number, number, number] = [
    snapshot.up[0] ?? 0,
    snapshot.up[1] ?? 1,
    snapshot.up[2] ?? 0,
  ];
  let right = crossVec(forward, upInput);
  if (Math.hypot(right[0], right[1], right[2]) < 1e-4) {
    right = crossVec(forward, [0, 1, 0]);
  }
  right = normalizeVec(right);
  const camUp = normalizeVec(crossVec(right, forward));
  return { pos, forward, right, camUp };
}

function intersectRaySphere(
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  center: readonly [number, number, number],
  radius: number
): number | null {
  const ocx = origin[0] - center[0];
  const ocy = origin[1] - center[1];
  const ocz = origin[2] - center[2];
  const b = ocx * dir[0] + ocy * dir[1] + ocz * dir[2];
  const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) {
    return null;
  }
  const sqrtD = Math.sqrt(disc);
  const t1 = -b - sqrtD;
  if (t1 > 0.15) {
    return t1;
  }
  const t2 = -b + sqrtD;
  return t2 > 0.15 ? t2 : null;
}

function projectToScreen(
  worldPos: readonly [number, number, number],
  basis: ReturnType<typeof getCameraBasis>,
  viewportWidth: number,
  viewportHeight: number
): {
  sx: number;
  sy: number;
  onScreen: boolean;
  angleRad: number;
  distance: number;
} {
  const dx = worldPos[0] - basis.pos[0];
  const dy = worldPos[1] - basis.pos[1];
  const dz = worldPos[2] - basis.pos[2];

  const zCam = dotVec([dx, dy, dz], basis.forward);
  const xCam = dotVec([dx, dy, dz], basis.right);
  const yCam = dotVec([dx, dy, dz], basis.camUp);

  const aspect = Math.max(0.5, viewportWidth / Math.max(1, viewportHeight));
  const tanHalfX = TAN_HALF_FOV_Y * aspect;

  if (zCam > 0.15) {
    const ndcX = xCam / (zCam * tanHalfX);
    const ndcY = yCam / (zCam * TAN_HALF_FOV_Y);
    const sx = (ndcX * 0.5 + 0.5) * viewportWidth;
    const sy = (0.5 - ndcY * 0.5) * viewportHeight;
    const onScreen = Math.abs(ndcX) <= 0.96 && Math.abs(ndcY) <= 0.96;
    const angleRad = Math.atan2(-yCam, xCam);
    return {
      sx,
      sy,
      onScreen,
      angleRad,
      distance: Math.hypot(dx, dy, dz),
    };
  }

  const fallbackX = Math.abs(xCam) < 0.01 && Math.abs(yCam) < 0.01 ? 1 : xCam;
  return {
    sx: viewportWidth * 0.5,
    sy: viewportHeight * 0.5,
    onScreen: false,
    angleRad: Math.atan2(-yCam, fallbackX),
    distance: Math.hypot(dx, dy, dz),
  };
}

function estimateDroneRangeBand(distanceMeters: number): RangeBand {
  if (distanceMeters <= 2.2) {
    return "close";
  }
  if (distanceMeters <= 3.6) {
    return "mid";
  }
  return "long";
}

function computeDronePosition(
  drone: DroneRuntime,
  simSec: number
): [number, number, number] {
  const spec = DRONE_SPECS[drone.archetype];
  const radiusRange = spec.maxRadius - spec.minRadius;
  const r =
    spec.minRadius +
    radiusRange * (0.5 + 0.5 * Math.sin(simSec * 0.85 + drone.phaseOffset));
  const x = drone.anchorOrigin[0] + Math.sin(drone.theta) * r;
  const z = drone.anchorOrigin[2] - Math.cos(drone.theta) * r;
  const y =
    drone.anchorOrigin[1] +
    drone.baseElevation +
    Math.sin(simSec * 1.75 + drone.phaseOffset * 1.3) * 0.2;
  return [x, y, z];
}

function stepDronesImmutable(
  drones: readonly DroneRuntime[],
  camPos: readonly [number, number, number],
  simSec: number,
  clampedDt: number
): {
  nextDrones: DroneRuntime[];
  telegraphChanged: boolean;
  firedAttacks: { damage: number; archetype: DroneArchetype }[];
} {
  let telegraphChanged = false;
  const firedAttacks: { damage: number; archetype: DroneArchetype }[] = [];

  const nextDrones = drones.map((drone) => {
    const spec = DRONE_SPECS[drone.archetype];
    const nextTheta = drone.theta + spec.orbitSpeedRad * drone.orbitDir * clampedDt;
    const tempDrone: DroneRuntime = { ...drone, theta: nextTheta };
    const nextWorldPos = computeDronePosition(tempDrone, simSec);
    const nextYawDeg =
      (Math.atan2(camPos[0] - nextWorldPos[0], camPos[2] - nextWorldPos[2]) *
        180) /
      Math.PI;

    let nextElapsed = drone.attackElapsedMs + clampedDt * 1000;
    let nextTelegraph =
      nextElapsed >= spec.attackIntervalMs - spec.telegraphDurationMs;

    if (nextElapsed >= spec.attackIntervalMs) {
      nextElapsed = 0;
      nextTelegraph = false;
      firedAttacks.push({
        damage: spec.attackDamage,
        archetype: drone.archetype,
      });
    }

    if (nextTelegraph !== drone.isTelegraphing) {
      telegraphChanged = true;
    }

    return {
      ...drone,
      theta: nextTheta,
      worldPos: nextWorldPos,
      yawDeg: nextYawDeg,
      attackElapsedMs: nextElapsed,
      isTelegraphing: nextTelegraph,
    };
  });

  return { nextDrones, telegraphChanged, firedAttacks };
}

export const DroneEntities: React.FC<DroneEntitiesProps> = ({
  active,
  paused,
  cameraTransformRef,
  viewportWidth,
  viewportHeight,
  onBridgeReady,
  onWaveStateChange,
  onDroneHitOrKilled,
  onMagDropShot,
  onPerkShot,
  onIncomingDroneFire,
  onOffScreenIndicators,
}) => {
  const dronesRef = useRef<DroneRuntime[]>([]);
  const dropsRef = useRef<MagDropViewModel[]>([]);
  const upgradesRef = useRef<UpgradeCoreViewModel[]>([]);
  const burstsRef = useRef<BurstEffect[]>([]);

  const droneNodeRefs = useRef<Record<string, ViroNode | null>>({});
  const hpFillRefs = useRef<Record<string, ViroBox | null>>({});
  const dropNodeRefs = useRef<Record<string, ViroNode | null>>({});
  const upgradeNodeRefs = useRef<Record<string, ViroNode | null>>({});

  const simTimeMsRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);
  const waveRef = useRef<number>(1);
  const waveTotalRef = useRef<number>(0);
  const nextEntityIdRef = useRef<number>(1);
  const indicatorEmitAccumMsRef = useRef<number>(0);
  const hadOffScreenRef = useRef<boolean>(false);

  const viewportRef = useRef({ width: viewportWidth, height: viewportHeight });
  useEffect(() => {
    viewportRef.current = { width: viewportWidth, height: viewportHeight };
  }, [viewportWidth, viewportHeight]);

  const [droneViews, setDroneViews] = useState<DroneViewModel[]>([]);
  const [dropViews, setDropViews] = useState<MagDropViewModel[]>([]);
  const [upgradeViews, setUpgradeViews] = useState<UpgradeCoreViewModel[]>([]);
  const [burstViews, setBurstViews] = useState<BurstEffect[]>([]);

  const syncDroneViews = useCallback(() => {
    setDroneViews(
      dronesRef.current.map((d) => ({
        id: d.id,
        archetype: d.archetype,
        initialPos: [...d.worldPos] as Viro3DPoint,
        isTelegraphing: d.isTelegraphing,
        hpRatio: Math.max(0, d.hp / Math.max(1, d.maxHp)),
      }))
    );
  }, []);

  const emitWaveHud = useCallback(
    (phase: "combat" | "upgrade_pick") => {
      onWaveStateChange?.({
        wave: waveRef.current,
        remaining: dronesRef.current.length,
        total: waveTotalRef.current,
        bossActive: dronesRef.current.some((d) => d.archetype === "boss_warden"),
        phase,
      });
    },
    [onWaveStateChange]
  );

  const spawnWave = useCallback(
    (waveNum: number) => {
      const basis = getCameraBasis(cameraTransformRef.current);
      const camYaw = Math.atan2(basis.forward[0], -basis.forward[2]);
      const archetypes = getWaveArchetypes(waveNum);
      waveRef.current = waveNum;
      waveTotalRef.current = archetypes.length;

      const simSec = simTimeMsRef.current / 1000;
      const spawned: DroneRuntime[] = archetypes.map((archetype, idx) => {
        const spec = DRONE_SPECS[archetype];
        const spreadAngle =
          archetypes.length <= 1
            ? 0
            : ((idx / (archetypes.length - 1)) - 0.5) * 1.65;
        const theta = camYaw + spreadAngle;
        const drone: DroneRuntime = {
          id: `drone-${nextEntityIdRef.current++}`,
          archetype,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          anchorOrigin: [basis.pos[0], basis.pos[1], basis.pos[2]],
          theta,
          orbitDir: idx % 2 === 0 ? 1 : -1,
          phaseOffset: idx * 1.45,
          baseElevation: archetype === "boss_warden" ? 0.28 : (idx % 3 - 1) * 0.24,
          worldPos: [0, 0, -2],
          yawDeg: 0,
          attackElapsedMs: idx * 900,
          isTelegraphing: false,
          flashUntilSimMs: 0,
        };
        drone.worldPos = computeDronePosition(drone, simSec);
        drone.yawDeg =
          (Math.atan2(
            basis.pos[0] - drone.worldPos[0],
            basis.pos[2] - drone.worldPos[2]
          ) *
            180) /
          Math.PI;
        return drone;
      });

      dronesRef.current = spawned;
      syncDroneViews();
      emitWaveHud("combat");
    },
    [cameraTransformRef, emitWaveHud, syncDroneViews]
  );

  const spawnUpgradeCanisters = useCallback(() => {
    const basis = getCameraBasis(cameraTransformRef.current);
    const flatFwd = normalizeVec([basis.forward[0], 0, basis.forward[2] || -0.001]);
    const flatRight = normalizeVec(crossVec(flatFwd, [0, 1, 0]));
    const perks = pickTwoUpgradePerks(waveRef.current);
    const dist = 1.85;
    const offsets = [-0.48, 0.48];

    const created: UpgradeCoreViewModel[] = perks.map((perk, idx) => ({
      id: `upg-${nextEntityIdRef.current++}`,
      perk,
      worldPos: [
        basis.pos[0] + flatFwd[0] * dist + flatRight[0] * offsets[idx],
        basis.pos[1] - 0.04,
        basis.pos[2] + flatFwd[2] * dist + flatRight[2] * offsets[idx],
      ],
    }));

    upgradesRef.current = created;
    setUpgradeViews([...created]);
    emitWaveHud("upgrade_pick");
  }, [cameraTransformRef, emitWaveHud]);

  const addBurst = useCallback(
    (worldPos: Viro3DPoint, color: string, isExplosion: boolean) => {
      const burst: BurstEffect = {
        id: `burst-${nextEntityIdRef.current++}`,
        worldPos: [...worldPos] as Viro3DPoint,
        color,
        isExplosion,
        expiresAtSimMs: simTimeMsRef.current + (isExplosion ? 520 : 220),
      };
      burstsRef.current = [...burstsRef.current.slice(-5), burst];
      setBurstViews([...burstsRef.current]);
    },
    []
  );

  // Cleanup indicators/bridge on unmount (Wave 1 spawns on first ViroGameLoop tick)
  useEffect(() => {
    return () => {
      onOffScreenIndicators?.([]);
      onBridgeReady(null);
    };
  }, [onBridgeReady, onOffScreenIndicators]);

  // Imperative raycast shot evaluator exposed to CombatScreen
  useEffect(() => {
    if (!active) {
      onBridgeReady(null);
      return;
    }

    const bridge: DroneWavesBridge = {
      shootAtReticle: (
        rx,
        ry,
        vpWidth,
        vpHeight,
        weapon,
        eyeCritMultiplier
      ): DroneShotOutcome => {
        const basis = getCameraBasis(cameraTransformRef.current);
        const aspect = Math.max(0.5, vpWidth / Math.max(1, vpHeight));
        const tanHalfX = TAN_HALF_FOV_Y * aspect;
        const ndcX = (rx / Math.max(1, vpWidth)) * 2 - 1;
        const ndcY = 1 - (ry / Math.max(1, vpHeight)) * 2;

        const rayDir = normalizeVec([
          basis.forward[0] +
            basis.right[0] * (ndcX * tanHalfX) +
            basis.camUp[0] * (ndcY * TAN_HALF_FOV_Y),
          basis.forward[1] +
            basis.right[1] * (ndcX * tanHalfX) +
            basis.camUp[1] * (ndcY * TAN_HALF_FOV_Y),
          basis.forward[2] +
            basis.right[2] * (ndcX * tanHalfX) +
            basis.camUp[2] * (ndcY * TAN_HALF_FOV_Y),
        ]);

        const coneScale = 1 + Math.max(0, weapon.hitConeRadius) * 0.015;

        // 1. Check Upgrade Canisters first (wave-clear perk selection)
        let bestUpgrade: { item: UpgradeCoreViewModel; dist: number } | null =
          null;
        for (const core of upgradesRef.current) {
          const hitT = intersectRaySphere(
            basis.pos,
            rayDir,
            core.worldPos,
            0.28 * coneScale
          );
          if (hitT !== null && (!bestUpgrade || hitT < bestUpgrade.dist)) {
            bestUpgrade = { item: core, dist: hitT };
          }
        }
        if (bestUpgrade) {
          const chosen = bestUpgrade.item;
          const proj = projectToScreen(chosen.worldPos, basis, vpWidth, vpHeight);
          addBurst(chosen.worldPos, chosen.perk.accentColor, true);
          upgradesRef.current = [];
          setUpgradeViews([]);
          onPerkShot?.(chosen.perk);
          spawnWave(waveRef.current + 1);
          return {
            kind: "upgrade_core",
            perk: chosen.perk,
            hitPointScreen: { x: proj.sx, y: proj.sy },
            worldPos: [...chosen.worldPos] as Viro3DPoint,
          };
        }

        // 2. Check Mid-Air Ammo Magazine Drops
        let bestDrop: { item: MagDropViewModel; dist: number } | null = null;
        for (const drop of dropsRef.current) {
          const hitT = intersectRaySphere(
            basis.pos,
            rayDir,
            drop.worldPos,
            0.22 * coneScale
          );
          if (hitT !== null && (!bestDrop || hitT < bestDrop.dist)) {
            bestDrop = { item: drop, dist: hitT };
          }
        }
        if (bestDrop) {
          const picked = bestDrop.item;
          const proj = projectToScreen(picked.worldPos, basis, vpWidth, vpHeight);
          addBurst(picked.worldPos, "#2DD4BF", false);
          dropsRef.current = dropsRef.current.filter((d) => d.id !== picked.id);
          setDropViews([...dropsRef.current]);
          onMagDropShot?.();
          return {
            kind: "mag_drop",
            dropId: picked.id,
            hitPointScreen: { x: proj.sx, y: proj.sy },
            worldPos: [...picked.worldPos] as Viro3DPoint,
          };
        }

        // 3. Check Active Drones (Eye Crit Sphere first, then Body Sphere)
        let bestDroneHit: {
          drone: DroneRuntime;
          zone: HitZone;
          dist: number;
          hitWorld: [number, number, number];
        } | null = null;

        for (const drone of dronesRef.current) {
          const spec = DRONE_SPECS[drone.archetype];
          const yawRad = (drone.yawDeg * Math.PI) / 180;
          const eyeCenter: [number, number, number] = [
            drone.worldPos[0] + Math.sin(yawRad) * spec.eyeForwardOffset,
            drone.worldPos[1],
            drone.worldPos[2] + Math.cos(yawRad) * spec.eyeForwardOffset,
          ];

          const eyeHitT = intersectRaySphere(
            basis.pos,
            rayDir,
            eyeCenter,
            spec.eyeRadius * 1.4 * coneScale
          );
          if (eyeHitT !== null) {
            if (!bestDroneHit || eyeHitT < bestDroneHit.dist) {
              bestDroneHit = {
                drone,
                zone: "HEADSHOT",
                dist: eyeHitT,
                hitWorld: eyeCenter,
              };
            }
            continue;
          }

          const bodyHitT = intersectRaySphere(
            basis.pos,
            rayDir,
            drone.worldPos,
            spec.bodyRadius * 1.15 * coneScale
          );
          if (bodyHitT !== null) {
            if (!bestDroneHit || bodyHitT < bestDroneHit.dist) {
              bestDroneHit = {
                drone,
                zone: "BODY",
                dist: bodyHitT,
                hitWorld: drone.worldPos,
              };
            }
          }
        }

        if (!bestDroneHit) {
          return { kind: "miss" };
        }

        const { drone, zone, dist, hitWorld } = bestDroneHit;
        const spec = DRONE_SPECS[drone.archetype];
        const rangeBand = estimateDroneRangeBand(dist);

        // Compute damage from weapon spec + Overcharge optic multiplier when hitting eye
        const baseDamage = evaluateZoneDamage(weapon, zone, rangeBand);
        const eyeBoostRatio =
          zone === "HEADSHOT"
            ? Math.max(1, eyeCritMultiplier / EYE_CRIT_BASE_MULTIPLIER)
            : 1;
        const damage = Math.max(1, Math.round(baseDamage * eyeBoostRatio));

        const nextHp = Math.max(0, drone.hp - damage);
        const flashUntilSimMs = simTimeMsRef.current + 120;

        const proj = projectToScreen(hitWorld, basis, vpWidth, vpHeight);
        const destroyed = nextHp <= 0;

        addBurst(
          hitWorld,
          destroyed ? "#FF4655" : zone === "HEADSHOT" ? "#F59E0B" : "#2DD4BF",
          destroyed
        );

        if (destroyed) {
          const dropChance = spec.magDropChance;
          if (Math.random() < dropChance) {
            const newDrop: MagDropViewModel = {
              id: `drop-${nextEntityIdRef.current++}`,
              worldPos: [...drone.worldPos],
              createdSimMs: simTimeMsRef.current,
            };
            dropsRef.current = [...dropsRef.current.slice(-3), newDrop];
            setDropViews([...dropsRef.current]);
          }

          dronesRef.current = dronesRef.current.filter((d) => d.id !== drone.id);
          const waveCleared = dronesRef.current.length === 0;
          syncDroneViews();
          onDroneHitOrKilled?.(true, waveCleared, drone.archetype);

          if (waveCleared) {
            spawnUpgradeCanisters();
          } else {
            emitWaveHud("combat");
          }
        } else {
          dronesRef.current = dronesRef.current.map((d) =>
            d.id === drone.id ? { ...d, hp: nextHp, flashUntilSimMs } : d
          );
          const barW = spec.bodyRadius * 2.1;
          const hpRatio = Math.max(0, nextHp / Math.max(1, drone.maxHp));
          const hpBox = hpFillRefs.current[drone.id];
          if (hpBox) {
            hpBox.setNativeProps({
              scale: [Math.max(0.01, hpRatio), 1, 1],
              position: [-(1 - hpRatio) * barW * 0.5, 0, 0.008],
            });
          }
          onDroneHitOrKilled?.(false, false, drone.archetype);
        }

        return {
          kind: "drone",
          droneId: drone.id,
          archetype: drone.archetype,
          zone,
          damage,
          rangeBand,
          destroyed,
          hitPointScreen: { x: proj.sx, y: proj.sy },
          worldPos: [...hitWorld] as Viro3DPoint,
        };
      },
    };

    onBridgeReady(bridge);
    return () => onBridgeReady(null);
  }, [
    active,
    addBurst,
    cameraTransformRef,
    emitWaveHud,
    onBridgeReady,
    onDroneHitOrKilled,
    onMagDropShot,
    onPerkShot,
    spawnUpgradeCanisters,
    spawnWave,
    syncDroneViews,
  ]);

  const handleLoopUpdate = useCallback(
    ({ dt }: ViroGameLoopUpdateEvent) => {
      if (!active || paused) {
        return;
      }

      if (!initializedRef.current) {
        initializedRef.current = true;
        spawnWave(1);
        return;
      }

      const clampedDt = Math.min(0.06, Math.max(0.001, dt));
      simTimeMsRef.current += clampedDt * 1000;
      const simSec = simTimeMsRef.current / 1000;
      const basis = getCameraBasis(cameraTransformRef.current);

      const step = stepDronesImmutable(
        dronesRef.current,
        basis.pos,
        simSec,
        clampedDt
      );
      dronesRef.current = step.nextDrones;

      for (const drone of step.nextDrones) {
        const node = droneNodeRefs.current[drone.id];
        if (node) {
          node.setNativeProps({
            position: drone.worldPos,
            rotation: [0, drone.yawDeg, 0],
          });
        }
      }

      for (const fired of step.firedAttacks) {
        onIncomingDroneFire?.(fired.damage, fired.archetype);
      }

      if (step.telegraphChanged) {
        syncDroneViews();
      }

      // Spin floating ammo drops
      for (const drop of dropsRef.current) {
        const node = dropNodeRefs.current[drop.id];
        if (node) {
          const bobY = Math.sin(simSec * 3.8 + drop.createdSimMs * 0.002) * 0.05;
          node.setNativeProps({
            position: [drop.worldPos[0], drop.worldPos[1] + bobY, drop.worldPos[2]],
            rotation: [10, (simSec * 120) % 360, 0],
          });
        }
      }

      // Spin upgrade canisters toward camera
      for (let i = 0; i < upgradesRef.current.length; i += 1) {
        const core = upgradesRef.current[i];
        const node = upgradeNodeRefs.current[core.id];
        if (node) {
          const bobY = Math.sin(simSec * 2.8 + i * 1.4) * 0.04;
          const yawDeg =
            (Math.atan2(
              basis.pos[0] - core.worldPos[0],
              basis.pos[2] - core.worldPos[2]
            ) *
              180) /
            Math.PI;
          node.setNativeProps({
            position: [core.worldPos[0], core.worldPos[1] + bobY, core.worldPos[2]],
            rotation: [0, yawDeg, 0],
          });
        }
      }

      // Expire particle bursts
      if (burstsRef.current.length > 0) {
        const alive = burstsRef.current.filter(
          (b) => b.expiresAtSimMs > simTimeMsRef.current
        );
        if (alive.length !== burstsRef.current.length) {
          burstsRef.current = alive;
          setBurstViews([...alive]);
        }
      }

      // Update off-screen indicators (~12 Hz)
      indicatorEmitAccumMsRef.current += clampedDt * 1000;
      if (indicatorEmitAccumMsRef.current >= 80) {
        indicatorEmitAccumMsRef.current = 0;
        const { width, height } = viewportRef.current;
        const offScreen: OffScreenDroneIndicator[] = [];
        for (const drone of dronesRef.current) {
          const proj = projectToScreen(drone.worldPos, basis, width, height);
          if (!proj.onScreen) {
            offScreen.push({
              id: drone.id,
              archetype: drone.archetype,
              angleRad: proj.angleRad,
              isTelegraphing: drone.isTelegraphing,
            });
          }
        }
        if (offScreen.length > 0 || hadOffScreenRef.current) {
          hadOffScreenRef.current = offScreen.length > 0;
          onOffScreenIndicators?.(offScreen);
        }
      }
    },
    [
      active,
      cameraTransformRef,
      onIncomingDroneFire,
      onOffScreenIndicators,
      paused,
      spawnWave,
      syncDroneViews,
    ]
  );

  if (!active) {
    return <></>;
  }

  return (
    <ViroNode>
      <ViroGameLoop onUpdate={handleLoopUpdate} />

      {/* Active 6DoF Drones */}
      {droneViews.map((drone) => {
        const spec = DRONE_SPECS[drone.archetype];
        const barW = spec.bodyRadius * 2.1;
        const isBoss = drone.archetype === "boss_warden";
        const isHeavy = drone.archetype === "heavy_shield";

        return (
          <ViroNode
            key={drone.id}
            ref={(node) => {
              droneNodeRefs.current[drone.id] = node;
            }}
            position={drone.initialPos}
          >
            {/* Central Chassis */}
            <ViroBox
              position={[0, 0, 0]}
              width={spec.bodyRadius * 1.45}
              height={spec.bodyRadius * 0.95}
              length={spec.bodyRadius * 1.3}
              materials={["droneHullSlateMat"]}
            />
            {/* Top Valorant Armor Cowl */}
            <ViroBox
              position={[0, spec.bodyRadius * 0.5, -spec.bodyRadius * 0.05]}
              width={spec.bodyRadius * 1.2}
              height={spec.bodyRadius * 0.22}
              length={spec.bodyRadius * 1.05}
              materials={[
                isBoss
                  ? "droneAccentCoralMat"
                  : isHeavy
                    ? "droneTealArmourMat"
                    : "dronePlateWhiteMat",
              ]}
            />
            {/* Left & Right Wings */}
            <ViroBox
              position={[-spec.bodyRadius * 1.05, spec.bodyRadius * 0.12, 0.02]}
              rotation={[0, 0, 14]}
              width={spec.bodyRadius * 0.72}
              height={spec.bodyRadius * 0.16}
              length={spec.bodyRadius * 0.58}
              materials={[isHeavy ? "droneTealArmourMat" : "droneHullSlateMat"]}
            />
            <ViroBox
              position={[spec.bodyRadius * 1.05, spec.bodyRadius * 0.12, 0.02]}
              rotation={[0, 0, -14]}
              width={spec.bodyRadius * 0.72}
              height={spec.bodyRadius * 0.16}
              length={spec.bodyRadius * 0.58}
              materials={[isHeavy ? "droneTealArmourMat" : "droneHullSlateMat"]}
            />
            {/* Emissive Thruster Wing Tips */}
            <ViroBox
              position={[-spec.bodyRadius * 1.38, spec.bodyRadius * 0.2, 0.02]}
              width={0.05}
              height={spec.bodyRadius * 0.28}
              length={spec.bodyRadius * 0.45}
              materials={[
                isBoss ? "droneAccentAmberMat" : "droneAccentTealMat",
              ]}
            />
            <ViroBox
              position={[spec.bodyRadius * 1.38, spec.bodyRadius * 0.2, 0.02]}
              width={0.05}
              height={spec.bodyRadius * 0.28}
              length={spec.bodyRadius * 0.45}
              materials={[
                isBoss ? "droneAccentAmberMat" : "droneAccentTealMat",
              ]}
            />
            {/* Heavy Shield / Boss Front Side Plates */}
            {(isHeavy || isBoss) && (
              <>
                <ViroBox
                  position={[
                    -spec.bodyRadius * 0.88,
                    -0.02,
                    spec.bodyRadius * 0.52,
                  ]}
                  rotation={[0, 22, 0]}
                  width={spec.bodyRadius * 0.36}
                  height={spec.bodyRadius * 0.88}
                  length={0.06}
                  materials={["droneTealArmourMat"]}
                />
                <ViroBox
                  position={[
                    spec.bodyRadius * 0.88,
                    -0.02,
                    spec.bodyRadius * 0.52,
                  ]}
                  rotation={[0, -22, 0]}
                  width={spec.bodyRadius * 0.36}
                  height={spec.bodyRadius * 0.88}
                  length={0.06}
                  materials={["droneTealArmourMat"]}
                />
              </>
            )}

            {/* Glowing Coral Central Optic Eye (2.5x/3x Weak-Point) */}
            <ViroSphere
              position={[0, 0, spec.eyeForwardOffset]}
              radius={spec.eyeRadius}
              widthSegmentCount={12}
              heightSegmentCount={12}
              materials={["droneEyeGlowMat"]}
            />

            {/* Attack Telegraph Charge Ring */}
            {drone.isTelegraphing && (
              <ViroNode position={[0, 0, spec.eyeForwardOffset + 0.03]}>
                <ViroSphere
                  radius={spec.eyeRadius * 1.75}
                  widthSegmentCount={12}
                  heightSegmentCount={12}
                  materials={["droneTelegraphMat"]}
                />
                <ViroOmniLight
                  position={[0, 0, 0.05]}
                  color="#FF4655"
                  intensity={650}
                  attenuationStartDistance={0.1}
                  attenuationEndDistance={1.6}
                />
              </ViroNode>
            )}

            {/* Floating 3D HP Bar Above Drone */}
            <ViroNode position={[0, spec.bodyRadius + 0.16, 0]}>
              <ViroBox
                position={[0, 0, 0]}
                width={barW + 0.02}
                height={0.042}
                length={0.012}
                materials={["droneHpBgMat"]}
              />
              <ViroBox
                ref={(node) => {
                  hpFillRefs.current[drone.id] = node;
                }}
                position={[-(1 - drone.hpRatio) * barW * 0.5, 0, 0.008]}
                scale={[Math.max(0.01, drone.hpRatio), 1, 1]}
                width={barW}
                height={0.024}
                length={0.014}
                materials={[
                  isBoss ? "droneBossHpFillMat" : "droneHpFillMat",
                ]}
              />
            </ViroNode>
          </ViroNode>
        );
      })}

      {/* Floating Mid-Air Magazine Drops (Shoot to Collect +1 MAG) */}
      {dropViews.map((drop) => (
        <ViroNode
          key={drop.id}
          ref={(node) => {
            dropNodeRefs.current[drop.id] = node;
          }}
          position={drop.worldPos}
        >
          <ViroBox
            position={[0, 0, 0]}
            width={0.08}
            height={0.22}
            length={0.11}
            materials={["droneHullSlateMat"]}
          />
          <ViroBox
            position={[0, 0.02, 0]}
            width={0.09}
            height={0.055}
            length={0.12}
            materials={["droneAccentTealMat"]}
          />
          <ViroOmniLight
            position={[0, 0.1, 0]}
            color="#2DD4BF"
            intensity={420}
            attenuationStartDistance={0.05}
            attenuationEndDistance={1.0}
          />
        </ViroNode>
      ))}

      {/* Wave-Clear Floating 3D Upgrade Canisters (Shoot-to-Pick) */}
      {upgradeViews.map((core) => {
        const isCoral = core.perk.id === "optic_overcharge";
        const isAmber = core.perk.id === "rapid_chamber";
        const matName = isCoral
          ? "droneAccentCoralMat"
          : isAmber
            ? "droneAccentAmberMat"
            : "droneAccentTealMat";

        return (
          <ViroNode
            key={core.id}
            ref={(node) => {
              upgradeNodeRefs.current[core.id] = node;
            }}
            position={core.worldPos}
          >
            <ViroBox
              position={[0, 0, 0]}
              width={0.18}
              height={0.32}
              length={0.18}
              materials={["droneHullSlateMat"]}
            />
            <ViroBox
              position={[0, 0, 0]}
              width={0.2}
              height={0.08}
              length={0.2}
              materials={[matName]}
            />
            <ViroBox
              position={[0, 0.18, 0]}
              width={0.14}
              height={0.04}
              length={0.14}
              materials={[matName]}
            />
            <ViroBox
              position={[0, -0.18, 0]}
              width={0.14}
              height={0.04}
              length={0.14}
              materials={[matName]}
            />
            <ViroOmniLight
              position={[0, 0, 0.18]}
              color={core.perk.accentColor}
              intensity={620}
              attenuationStartDistance={0.1}
              attenuationEndDistance={1.5}
            />
            <ViroText
              text={`${core.perk.title}\n${core.perk.subtitle}`}
              position={[0, 0.36, 0]}
              scale={[0.28, 0.28, 0.28]}
              style={{
                fontFamily: "sans-serif",
                fontSize: 28,
                fontWeight: "bold",
                color: core.perk.accentColor,
                textAlign: "center",
                textAlignVertical: "center",
              }}
              outerStroke={{
                type: "Outline",
                width: 3,
                color: "#05070B",
              }}
              maxLines={2}
            />
          </ViroNode>
        );
      })}

      {/* Stylized Spark / Explosion Particle Bursts */}
      {burstViews.map((burst) => (
        <ViroNode key={burst.id} position={burst.worldPos}>
          <ViroParticleEmitter
            position={[0, 0, 0]}
            duration={burst.isExplosion ? 480 : 200}
            loop={false}
            run
            fixedToEmitter={false}
            image={{
              source: SPARK_IMAGE,
              width: burst.isExplosion ? 0.28 : 0.14,
              height: burst.isExplosion ? 0.28 : 0.14,
            }}
            spawnBehavior={{
              emissionRatePerSecond: [0, 0],
              particleLifetime: burst.isExplosion ? [0.22, 0.45] : [0.1, 0.2],
              maxParticles: burst.isExplosion ? 26 : 12,
              emissionBurst: [
                {
                  time: 0,
                  min: burst.isExplosion ? 18 : 8,
                  max: burst.isExplosion ? 24 : 12,
                  cycles: 1,
                },
              ],
              spawnVolume: {
                shape: "sphere",
                params: [burst.isExplosion ? 0.16 : 0.05],
                spawnOnSurface: true,
              },
            }}
            particleAppearance={{
              opacity: {
                initialRange: [0.95, 1.0],
                factor: "Time",
                interpolation: [{ interval: [0, 1], endValue: 0 }],
              },
              scale: {
                initialRange: [
                  [0.9, 0.9, 0.9],
                  [1.3, 1.3, 1.3],
                ],
                factor: "Time",
                interpolation: [
                  { interval: [0, 1], endValue: [0.15, 0.15, 0.15] },
                ],
              },
            }}
            particlePhysics={{
              velocity: {
                initialRange: burst.isExplosion
                  ? [
                      [-1.6, -1.2, -1.6],
                      [1.6, 1.8, 1.6],
                    ]
                  : [
                      [-0.9, -0.6, -0.9],
                      [0.9, 0.9, 0.9],
                    ],
              },
            }}
          />
          {burst.isExplosion && (
            <ViroOmniLight
              position={[0, 0, 0]}
              color={burst.color}
              intensity={750}
              attenuationStartDistance={0.1}
              attenuationEndDistance={1.8}
            />
          )}
        </ViroNode>
      ))}
    </ViroNode>
  );
};
