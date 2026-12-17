import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ViroAmbientLight,
  ViroARCamera,
  ViroARScene,
  ViroBox,
  ViroDirectionalLight,
  ViroGameLoop,
  ViroMaterials,
  ViroNode,
  ViroOmniLight,
  ViroParticleEmitter,
  ViroPolyline,
  ViroSphere,
} from "@reactvision/react-viro";
import type {
  Viro3DPoint,
  ViroAnchor,
  ViroAnchorFoundMap,
  ViroAnchorUpdatedMap,
  ViroARHitTestResult,
  ViroCameraARHitTest,
  ViroCameraTransform,
  ViroTrackingReason,
  ViroTrackingState,
} from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";
import type { DroneArchetype, DronePerkSpec } from "../game-core/droneWaves";
import type { WeaponId } from "../game-core/weapons";
import {
  DepthCoverSample,
  evaluateDepthOcclusion,
} from "../vision/hitCheck";
import type { ScreenBoundingBox } from "../vision/PersonTracker";
import {
  CameraOrientationSnapshot,
  DroneEntities,
  DroneWaveHudState,
  DroneWavesBridge,
  OffScreenDroneIndicator,
} from "./DroneEntities";
import { WeaponRig } from "./WeaponRig";

const SMOKE_IMAGE = require("../../assets/images/smoke.png");
const SPARK_IMAGE = require("../../assets/images/spark.png");

ViroMaterials.createMaterials({
  pickupMagBodyMat: {
    diffuseColor: "#1C222B",
    lightingModel: "PBR",
    roughness: 0.55,
    metalness: 0.25,
  },
  pickupMagGlowMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#2DD4BF",
    lightingModel: "Constant",
  },
  smokeCloudCoreMat: {
    diffuseColor: "#CBD5E1",
    lightingModel: "Constant",
    alpha: 0.44,
  },
  smokeCloudRimMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#14B8A6",
    lightingModel: "Constant",
    alpha: 0.2,
  },
  tracerTealMat: {
    diffuseColor: "#2DD4BF",
    emissionColor: "#2DD4BF",
    lightingModel: "Constant",
  },
  tracerCoralMat: {
    diffuseColor: "#FF4655",
    emissionColor: "#FF4655",
    lightingModel: "Constant",
  },
  tracerAmberMat: {
    diffuseColor: "#F59E0B",
    emissionColor: "#F59E0B",
    lightingModel: "Constant",
  },
});

export const FLOOR_SCAN_REQUIRED_MS = 1500;
const FLOOR_HIT_GRACE_MS = 260;
const FLOOR_SCAN_COOLDOWN_MS = 800;
const DEPTH_HITTEST_TIMEOUT_MS = 75;
const TRACER_DURATION_MS = 90;
const TRACER_TAN_HALF_FOV_Y = 0.44;

export type SpawnTracerFn = (
  shotScreenX: number,
  shotScreenY: number,
  muzzleColor: string,
  isAiming: boolean,
  distanceMeters?: number
) => void;

export type DepthCoverProbeFn = (
  rx: number,
  ry: number,
  personBox: ScreenBoundingBox
) => Promise<DepthCoverSample | null>;

export interface CombatSceneAppProps {
  readonly weaponId: WeaponId;
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly isEmpty: boolean;
  readonly fireSequence: number;
  readonly adsZoomOffset: number;
  readonly canScavengeAmmo: boolean;
  readonly smokeActive: boolean;
  readonly smokeTriggerId: number;
  readonly isDroneWaves: boolean;
  readonly paused: boolean;
  readonly droneResetSeq?: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly onDepthReady?: () => void;
  readonly onDepthProbeReady?: (probe: DepthCoverProbeFn | null) => void;
  readonly onTracerSpawnerReady?: (spawner: SpawnTracerFn | null) => void;
  readonly onShooterSpeedChange?: (speedMps: number) => void;
  readonly onDroneBridgeReady?: (bridge: DroneWavesBridge | null) => void;
  readonly onDroneWaveStateChange?: (state: DroneWaveHudState) => void;
  readonly onDroneHitOrKilled?: (
    destroyed: boolean,
    waveCleared: boolean,
    archetype: DroneArchetype
  ) => void;
  readonly onDroneMagDropShot?: () => void;
  readonly onDronePerkShot?: (perk: DronePerkSpec) => void;
  readonly onIncomingDroneFire?: (
    damage: number,
    archetype: DroneArchetype
  ) => void;
  readonly onOffScreenDroneIndicators?: (
    indicators: OffScreenDroneIndicator[]
  ) => void;
  readonly onFloorScanProgress?: (scanning: boolean, progress: number) => void;
  readonly onFloorScanComplete?: () => void;
  readonly onTrackingChange?: (
    state: ViroTrackingState,
    reason: ViroTrackingReason
  ) => void;
}

type CombatARSceneProps = {
  arSceneNavigator?: {
    viroAppProps?: CombatSceneAppProps;
  };
  sceneNavigator?: {
    viroAppProps?: CombatSceneAppProps;
  };
};

interface RicochetBurst {
  readonly id: number;
  readonly position: Viro3DPoint;
  readonly expiresAtSimMs: number;
}

interface BulletTracer {
  readonly id: number;
  readonly points: [Viro3DPoint, Viro3DPoint];
  readonly materialName: string;
  readonly expiresAtSimMs: number;
}

function getTracerMaterialName(muzzleColor: string): string {
  switch (muzzleColor.toUpperCase()) {
    case "#FF4655":
      return "tracerCoralMat";
    case "#F59E0B":
      return "tracerAmberMat";
    default:
      return "tracerTealMat";
  }
}

function normalizeVec3(v: readonly [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function crossVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number]
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

const FLOOR_HIT_TYPES = new Set([
  "ExistingPlaneUsingExtent",
  "ExistingPlane",
  "EstimatedHorizontalPlane",
]);

function isHorizontalFloorPlane(anchor: ViroAnchor): boolean {
  if (anchor.type !== "plane") {
    return false;
  }
  return (
    anchor.alignment === "HorizontalUpward" ||
    anchor.alignment === "Horizontal" ||
    anchor.classification === "Floor"
  );
}

function extractDepthHit(
  results: ViroARHitTestResult[],
  camPos: Viro3DPoint
): { depthMeters: number; position: [number, number, number] } | null {
  if (!Array.isArray(results) || results.length === 0) {
    return null;
  }

  const depthResult =
    results.find(
      (r) => r.type === "DepthPoint" && (r.depthConfidence ?? 1) >= 0.15
    ) ??
    results.find(
      (r) => r.hasDepthData && typeof r.depthValue === "number" && r.depthValue > 0
    );

  if (!depthResult) {
    return null;
  }

  const pos = depthResult.transform.position;
  const distFromCam = Math.hypot(
    (pos[0] ?? 0) - (camPos[0] ?? 0),
    (pos[1] ?? 0) - (camPos[1] ?? 0),
    (pos[2] ?? 0) - (camPos[2] ?? 0)
  );
  const depthMeters =
    typeof depthResult.depthValue === "number" && depthResult.depthValue > 0.05
      ? depthResult.depthValue
      : distFromCam;

  if (!Number.isFinite(depthMeters) || depthMeters <= 0.05) {
    return null;
  }

  return {
    depthMeters,
    position: [pos[0] ?? 0, pos[1] ?? 0, pos[2] ?? 0],
  };
}

async function hitTestPointWithTimeout(
  scene: ViroARScene,
  x: number,
  y: number
): Promise<ViroARHitTestResult[]> {
  try {
    const resultPromise = scene.performARHitTestWithPoint(
      Math.round(x),
      Math.round(y)
    );
    const timeoutPromise = new Promise<ViroARHitTestResult[]>((resolve) => {
      setTimeout(() => resolve([]), DEPTH_HITTEST_TIMEOUT_MS);
    });
    return await Promise.race([resultPromise, timeoutPromise]);
  } catch {
    return [];
  }
}

const CombatARScene = (props: CombatARSceneProps = {}): React.JSX.Element => {
  const appProps =
    props.arSceneNavigator?.viroAppProps ?? props.sceneNavigator?.viroAppProps;

  const arSceneRef = useRef<ViroARScene | null>(null);
  const floorPlanesRef = useRef<Map<string, ViroAnchor>>(new Map());
  const latestFloorPointRef = useRef<Viro3DPoint | null>(null);
  const latestSmokeAnchorRef = useRef<Viro3DPoint>([0, -0.15, -1.75]);
  const cameraTransformRef = useRef<CameraOrientationSnapshot>({
    position: [0, 0, 0],
    forward: [0, 0, -1],
    up: [0, 1, 0],
  });

  const pickupNodeRef = useRef<ViroNode | null>(null);
  const pickupPhaseRef = useRef<number>(0);

  const [magPickupPos, setMagPickupPos] = useState<Viro3DPoint | null>(null);
  const magPickupPosRef = useRef<Viro3DPoint | null>(null);
  const [smokeCloudPos, setSmokeCloudPos] = useState<Viro3DPoint>([
    0, -0.15, -1.75,
  ]);

  const ricochetsRef = useRef<RicochetBurst[]>([]);
  const [ricochets, setRicochets] = useState<RicochetBurst[]>([]);
  const tracersRef = useRef<BulletTracer[]>([]);
  const [tracers, setTracers] = useState<BulletTracer[]>([]);
  const simMsRef = useRef<number>(0);
  const nextRicochetIdRef = useRef<number>(1);
  const nextTracerIdRef = useRef<number>(1);

  const prevCameraSampleRef = useRef<{
    pos: [number, number, number];
    atMs: number;
    smoothedSpeedMps: number;
    lastEmitMs: number;
    lastEmittedSpeed: number;
  } | null>(null);

  const lastFloorHitAtMsRef = useRef<number>(0);
  const scanAccumMsRef = useRef<number>(0);
  const cooldownUntilMsRef = useRef<number>(0);
  const lastReportedScanningRef = useRef<boolean>(false);
  const lastReportedPctRef = useRef<number>(-1);

  const canScavengeAmmo = appProps?.canScavengeAmmo ?? false;
  const smokeActive = appProps?.smokeActive ?? false;
  const smokeTriggerId = appProps?.smokeTriggerId ?? 0;
  const isDroneWaves = appProps?.isDroneWaves ?? false;
  const paused = appProps?.paused ?? false;
  const onDepthProbeReady = appProps?.onDepthProbeReady;
  const onTracerSpawnerReady = appProps?.onTracerSpawnerReady;
  const onShooterSpeedChange = appProps?.onShooterSpeedChange;
  const onDroneBridgeReady = appProps?.onDroneBridgeReady;

  const viewportSizeRef = useRef({
    width: appProps?.viewportWidth ?? 800,
    height: appProps?.viewportHeight ?? 400,
  });
  useEffect(() => {
    viewportSizeRef.current = {
      width: appProps?.viewportWidth ?? 800,
      height: appProps?.viewportHeight ?? 400,
    };
  }, [appProps?.viewportHeight, appProps?.viewportWidth]);

  useEffect(() => {
    if (smokeTriggerId > 0) {
      setSmokeCloudPos(latestSmokeAnchorRef.current);
    }
  }, [smokeTriggerId]);

  useEffect(() => {
    if (!canScavengeAmmo) {
      if (magPickupPosRef.current !== null) {
        magPickupPosRef.current = null;
        setMagPickupPos(null);
      }
      return;
    }

    if (magPickupPosRef.current === null && latestFloorPointRef.current !== null) {
      magPickupPosRef.current = latestFloorPointRef.current;
      setMagPickupPos(latestFloorPointRef.current);
    }
  }, [canScavengeAmmo]);

  const spawnRicochetBurst = useCallback((worldPos: Viro3DPoint) => {
    const burst: RicochetBurst = {
      id: nextRicochetIdRef.current++,
      position: [...worldPos] as Viro3DPoint,
      expiresAtSimMs: simMsRef.current + 135,
    };
    ricochetsRef.current = [...ricochetsRef.current.slice(-3), burst];
    setRicochets([...ricochetsRef.current]);
  }, []);

  // Register imperative DepthPoint cover probe function with CombatScreen
  useEffect(() => {
    if (!onDepthProbeReady) {
      return;
    }

    const probe: DepthCoverProbeFn = async (rx, ry, personBox) => {
      const scene = arSceneRef.current;
      if (!scene) {
        return null;
      }

      const camPos = cameraTransformRef.current.position;
      const cx = personBox.x + personBox.width * 0.5;
      const cy = personBox.y + personBox.height * 0.5;
      const samplePoints: [number, number][] = [
        [rx, ry],
        [cx, personBox.y + personBox.height * 0.3],
        [cx, cy],
        [cx, personBox.y + personBox.height * 0.68],
        [cx - personBox.width * 0.08, cy],
        [cx + personBox.width * 0.08, cy],
      ];

      const rawResults = await Promise.all(
        samplePoints.map(([px, py]) => hitTestPointWithTimeout(scene, px, py))
      );

      const crosshairHit = extractDepthHit(rawResults[0], camPos);
      if (!crosshairHit) {
        return null;
      }

      const targetDepths: number[] = [];
      for (let i = 1; i < rawResults.length; i += 1) {
        const hit = extractDepthHit(rawResults[i], camPos);
        if (hit) {
          targetDepths.push(hit.depthMeters);
        }
      }

      if (targetDepths.length === 0) {
        return null;
      }

      const evaluation = evaluateDepthOcclusion(
        crosshairHit.depthMeters,
        targetDepths,
        crosshairHit.position
      );

      if (evaluation.blocked && evaluation.worldHitPosition) {
        spawnRicochetBurst([...evaluation.worldHitPosition] as Viro3DPoint);
      }

      return evaluation;
    };

    onDepthProbeReady(probe);
    return () => onDepthProbeReady(null);
  }, [onDepthProbeReady, spawnRicochetBurst]);

  // Register imperative 90ms 3D bullet tracer spawner with CombatScreen
  useEffect(() => {
    if (!onTracerSpawnerReady) {
      return;
    }

    const spawner: SpawnTracerFn = (
      shotScreenX,
      shotScreenY,
      muzzleColor,
      isAiming,
      distanceMeters = 8
    ) => {
      const snap = cameraTransformRef.current;
      const pos: [number, number, number] = [
        snap.position[0] ?? 0,
        snap.position[1] ?? 0,
        snap.position[2] ?? 0,
      ];
      const forward = normalizeVec3([
        snap.forward[0] ?? 0,
        snap.forward[1] ?? 0,
        snap.forward[2] ?? -1,
      ]);
      const upIn: [number, number, number] = [
        snap.up[0] ?? 0,
        snap.up[1] ?? 1,
        snap.up[2] ?? 0,
      ];
      let right = crossVec3(forward, upIn);
      if (Math.hypot(right[0], right[1], right[2]) < 1e-4) {
        right = crossVec3(forward, [0, 1, 0]);
      }
      right = normalizeVec3(right);
      const camUp = normalizeVec3(crossVec3(right, forward));

      const barrelOffsetX = isAiming ? 0.0 : 0.13;
      const barrelOffsetY = isAiming ? -0.045 : -0.11;
      const startPos: Viro3DPoint = [
        pos[0] + right[0] * barrelOffsetX + camUp[0] * barrelOffsetY + forward[0] * 0.48,
        pos[1] + right[1] * barrelOffsetX + camUp[1] * barrelOffsetY + forward[1] * 0.48,
        pos[2] + right[2] * barrelOffsetX + camUp[2] * barrelOffsetY + forward[2] * 0.48,
      ];

      const { width: vpW, height: vpH } = viewportSizeRef.current;
      const aspect = Math.max(0.5, vpW / Math.max(1, vpH));
      const tanHalfX = TRACER_TAN_HALF_FOV_Y * aspect;
      const ndcX = (shotScreenX / Math.max(1, vpW)) * 2 - 1;
      const ndcY = 1 - (shotScreenY / Math.max(1, vpH)) * 2;

      const rayDir = normalizeVec3([
        forward[0] + right[0] * (ndcX * tanHalfX) + camUp[0] * (ndcY * TRACER_TAN_HALF_FOV_Y),
        forward[1] + right[1] * (ndcX * tanHalfX) + camUp[1] * (ndcY * TRACER_TAN_HALF_FOV_Y),
        forward[2] + right[2] * (ndcX * tanHalfX) + camUp[2] * (ndcY * TRACER_TAN_HALF_FOV_Y),
      ]);

      const rangeM = Math.max(2.5, Math.min(18, distanceMeters));
      const endPos: Viro3DPoint = [
        pos[0] + rayDir[0] * rangeM,
        pos[1] + rayDir[1] * rangeM,
        pos[2] + rayDir[2] * rangeM,
      ];

      const tracer: BulletTracer = {
        id: nextTracerIdRef.current++,
        points: [startPos, endPos],
        materialName: getTracerMaterialName(muzzleColor),
        expiresAtSimMs: simMsRef.current + TRACER_DURATION_MS,
      };
      tracersRef.current = [...tracersRef.current.slice(-5), tracer];
      setTracers([...tracersRef.current]);
    };

    onTracerSpawnerReady(spawner);
    return () => onTracerSpawnerReady(null);
  }, [onTracerSpawnerReady]);

  const sampleCameraVelocity = useCallback(
    (camPos: Viro3DPoint) => {
      const nowMs = Date.now();
      const x = camPos[0] ?? 0;
      const y = camPos[1] ?? 0;
      const z = camPos[2] ?? 0;
      const prev = prevCameraSampleRef.current;

      if (!prev) {
        prevCameraSampleRef.current = {
          pos: [x, y, z],
          atMs: nowMs,
          smoothedSpeedMps: 0,
          lastEmitMs: nowMs,
          lastEmittedSpeed: 0,
        };
        return;
      }

      const dtSec = (nowMs - prev.atMs) / 1000;
      if (dtSec < 0.04) {
        return;
      }

      const dist = Math.hypot(x - prev.pos[0], y - prev.pos[1], z - prev.pos[2]);
      prev.pos = [x, y, z];
      prev.atMs = nowMs;

      // Ignore sudden AR relocalization jumps (> 1.5m inside 0.25s)
      if (dist > 1.5 && dtSec < 0.25) {
        return;
      }

      const instSpeed = Math.min(8, dist / dtSec);
      const alpha = 1 - Math.exp(-dtSec / 0.15);
      prev.smoothedSpeedMps =
        prev.smoothedSpeedMps + (instSpeed - prev.smoothedSpeedMps) * alpha;

      if (
        nowMs - prev.lastEmitMs >= 80 &&
        Math.abs(prev.smoothedSpeedMps - prev.lastEmittedSpeed) >= 0.04
      ) {
        prev.lastEmitMs = nowMs;
        prev.lastEmittedSpeed = prev.smoothedSpeedMps;
        onShooterSpeedChange?.(prev.smoothedSpeedMps);
      }
    },
    [onShooterSpeedChange]
  );

  const handleAnchorUpdate = useCallback(
    (anchor: ViroAnchorFoundMap | ViroAnchorUpdatedMap) => {
      if (isHorizontalFloorPlane(anchor)) {
        floorPlanesRef.current.set(anchor.anchorId, anchor);
        if (latestFloorPointRef.current === null) {
          const anchorPoint: Viro3DPoint = [
            anchor.position[0] + (anchor.center?.[0] ?? 0),
            anchor.position[1] + (anchor.center?.[1] ?? 0),
            anchor.position[2] + (anchor.center?.[2] ?? 0),
          ];
          latestFloorPointRef.current = anchorPoint;
          if (canScavengeAmmo && magPickupPosRef.current === null) {
            magPickupPosRef.current = anchorPoint;
            setMagPickupPos(anchorPoint);
          }
        }
      }
    },
    [canScavengeAmmo]
  );

  const handleAnchorRemoved = useCallback((anchor?: ViroAnchor) => {
    if (anchor?.anchorId) {
      floorPlanesRef.current.delete(anchor.anchorId);
    }
  }, []);

  const handleCameraTransformUpdate = useCallback(
    (t: ViroCameraTransform) => {
      cameraTransformRef.current = {
        position: t.position,
        forward: t.forward,
        up: t.up,
      };
      sampleCameraVelocity(t.position);
    },
    [sampleCameraVelocity]
  );

  const handleCameraARHitTest = useCallback(
    (event: ViroCameraARHitTest) => {
      const camPos = event.cameraOrientation.position;
      const camFwd = event.cameraOrientation.forward;
      const camUp = event.cameraOrientation.up;
      cameraTransformRef.current = {
        position: camPos,
        forward: camFwd,
        up: camUp,
      };
      sampleCameraVelocity(camPos);

      latestSmokeAnchorRef.current = [
        (camPos[0] ?? 0) + (camFwd[0] ?? 0) * 1.8,
        (camPos[1] ?? 0) + (camFwd[1] ?? 0) * 1.8 - 0.15,
        (camPos[2] ?? 0) + (camFwd[2] ?? -1) * 1.8,
      ];

      const floorHit = event.hitTestResults.find((result) =>
        FLOOR_HIT_TYPES.has(result.type)
      );
      if (floorHit) {
        latestFloorPointRef.current = floorHit.transform.position;
        if (canScavengeAmmo && magPickupPosRef.current === null) {
          magPickupPosRef.current = floorHit.transform.position;
          setMagPickupPos(floorHit.transform.position);
        }
      }

      const forwardY = event.cameraOrientation.forward[1] ?? 0;
      const lookingAtFloorAngle = forwardY < -0.35;
      if (!lookingAtFloorAngle) {
        return;
      }

      const hasTrackedPlane = floorPlanesRef.current.size > 0;
      if (floorHit && (hasTrackedPlane || event.hitTestResults.length > 0)) {
        lastFloorHitAtMsRef.current = Date.now();
      }
    },
    [canScavengeAmmo, sampleCameraVelocity]
  );

  const handleLoopUpdate = useCallback(
    ({ dt }: ViroGameLoopUpdateEvent) => {
      simMsRef.current += Math.min(0.06, Math.max(0.001, dt)) * 1000;

      // Expire cover ricochet spark bursts
      if (ricochetsRef.current.length > 0) {
        const remaining = ricochetsRef.current.filter(
          (r) => r.expiresAtSimMs > simMsRef.current
        );
        if (remaining.length !== ricochetsRef.current.length) {
          ricochetsRef.current = remaining;
          setRicochets([...remaining]);
        }
      }

      // Expire 90ms 3D bullet tracer streaks
      if (tracersRef.current.length > 0) {
        const activeTracers = tracersRef.current.filter(
          (t) => t.expiresAtSimMs > simMsRef.current
        );
        if (activeTracers.length !== tracersRef.current.length) {
          tracersRef.current = activeTracers;
          setTracers([...activeTracers]);
        }
      }

      // Animate floating 3D floor magazine pickup
      if (magPickupPosRef.current !== null && pickupNodeRef.current) {
        pickupPhaseRef.current += dt;
        const bobY = Math.sin(pickupPhaseRef.current * 3.2) * 0.028;
        const spinDeg = (pickupPhaseRef.current * 95) % 360;
        const base = magPickupPosRef.current;
        pickupNodeRef.current.setNativeProps({
          position: [base[0], base[1] + 0.1 + bobY, base[2]],
          rotation: [12, spinDeg, 0],
        });
      }

      if (!appProps) {
        return;
      }

      const nowMs = Date.now();
      const canScan =
        appProps.canScavengeAmmo && nowMs >= cooldownUntilMsRef.current;

      if (!canScan) {
        if (scanAccumMsRef.current > 0 || lastReportedScanningRef.current) {
          scanAccumMsRef.current = 0;
          lastReportedScanningRef.current = false;
          lastReportedPctRef.current = 0;
          appProps.onFloorScanProgress?.(false, 0);
        }
        return;
      }

      const aimingAtFloor =
        nowMs - lastFloorHitAtMsRef.current <= FLOOR_HIT_GRACE_MS;

      if (aimingAtFloor) {
        scanAccumMsRef.current = Math.min(
          FLOOR_SCAN_REQUIRED_MS,
          scanAccumMsRef.current + dt * 1000
        );
      } else {
        scanAccumMsRef.current = Math.max(
          0,
          scanAccumMsRef.current - dt * 1000 * 1.5
        );
      }

      const progress = Math.min(
        1,
        scanAccumMsRef.current / FLOOR_SCAN_REQUIRED_MS
      );
      const scanning = scanAccumMsRef.current > 0;
      const pctBucket = Math.round(progress * 20);

      if (
        scanning !== lastReportedScanningRef.current ||
        pctBucket !== lastReportedPctRef.current
      ) {
        lastReportedScanningRef.current = scanning;
        lastReportedPctRef.current = pctBucket;
        appProps.onFloorScanProgress?.(scanning, progress);
      }

      if (scanAccumMsRef.current >= FLOOR_SCAN_REQUIRED_MS) {
        scanAccumMsRef.current = 0;
        cooldownUntilMsRef.current = nowMs + FLOOR_SCAN_COOLDOWN_MS;
        lastReportedScanningRef.current = false;
        lastReportedPctRef.current = 0;
        magPickupPosRef.current = null;
        setMagPickupPos(null);
        appProps.onFloorScanProgress?.(false, 0);
        appProps.onFloorScanComplete?.();
      }
    },
    [appProps]
  );

  const stableDroneBridgeHandler = useCallback(
    (bridge: DroneWavesBridge | null) => {
      onDroneBridgeReady?.(bridge);
    },
    [onDroneBridgeReady]
  );

  return (
    <ViroARScene
      ref={arSceneRef}
      anchorDetectionTypes={["planesHorizontal"]}
      onAnchorFound={handleAnchorUpdate}
      onAnchorUpdated={handleAnchorUpdate}
      onAnchorRemoved={handleAnchorRemoved}
      onCameraARHitTest={handleCameraARHitTest}
      onCameraTransformUpdate={handleCameraTransformUpdate}
      onDepthReady={appProps?.onDepthReady}
      onTrackingUpdated={appProps?.onTrackingChange}
    >
      <ViroAmbientLight color="#ffffff" intensity={340} />
      <ViroDirectionalLight
        color="#e6eefc"
        intensity={520}
        direction={[-0.25, -1.0, -0.45]}
      />
      <ViroGameLoop onUpdate={handleLoopUpdate} />

      {/* 6DoF AR Drone Waves Mode */}
      {isDroneWaves && (
        <DroneEntities
          key={`drones-${appProps?.droneResetSeq ?? 0}`}
          active={isDroneWaves}
          paused={paused}
          cameraTransformRef={cameraTransformRef}
          viewportWidth={appProps?.viewportWidth ?? 800}
          viewportHeight={appProps?.viewportHeight ?? 400}
          onBridgeReady={stableDroneBridgeHandler}
          onWaveStateChange={appProps?.onDroneWaveStateChange}
          onDroneHitOrKilled={appProps?.onDroneHitOrKilled}
          onMagDropShot={appProps?.onDroneMagDropShot}
          onPerkShot={appProps?.onDronePerkShot}
          onIncomingDroneFire={appProps?.onIncomingDroneFire}
          onOffScreenIndicators={appProps?.onOffScreenDroneIndicators}
        />
      )}

      {/* 90ms Stylized 3D Bullet Tracer Streaks */}
      {tracers.map((tracer) => (
        <ViroPolyline
          key={`tr-${tracer.id}`}
          points={tracer.points}
          thickness={0.014}
          materials={[tracer.materialName]}
        />
      ))}

      {/* 120ms Cover Ricochet Spark Burst at Real-World DepthPoint */}
      {ricochets.map((ricochet) => (
        <ViroNode key={`rico-${ricochet.id}`} position={ricochet.position}>
          <ViroParticleEmitter
            position={[0, 0, 0]}
            duration={120}
            loop={false}
            run
            fixedToEmitter={false}
            image={{
              source: SPARK_IMAGE,
              width: 0.14,
              height: 0.14,
            }}
            spawnBehavior={{
              emissionRatePerSecond: [0, 0],
              particleLifetime: [0.08, 0.12],
              maxParticles: 10,
              emissionBurst: [{ time: 0, min: 7, max: 10, cycles: 1 }],
              spawnVolume: {
                shape: "sphere",
                params: [0.03],
                spawnOnSurface: true,
              },
            }}
            particleAppearance={{
              opacity: {
                initialRange: [0.95, 1],
                factor: "Time",
                interpolation: [{ interval: [0, 1], endValue: 0 }],
              },
              scale: {
                initialRange: [
                  [0.7, 0.7, 0.7],
                  [1.1, 1.1, 1.1],
                ],
                factor: "Time",
                interpolation: [
                  { interval: [0, 1], endValue: [0.1, 0.1, 0.1] },
                ],
              },
            }}
            particlePhysics={{
              velocity: {
                initialRange: [
                  [-1.2, -0.5, -1.2],
                  [1.2, 1.1, 1.2],
                ],
              },
            }}
          />
        </ViroNode>
      ))}

      {/* Glowing Stylized 3D Ammo Magazine on Detected Floor Plane when Low/Empty */}
      {canScavengeAmmo && magPickupPos !== null && (
        <ViroNode
          ref={pickupNodeRef}
          position={[magPickupPos[0], magPickupPos[1] + 0.1, magPickupPos[2]]}
          rotation={[12, 0, 0]}
        >
          <ViroBox
            position={[0, 0, 0]}
            width={0.045}
            height={0.14}
            length={0.075}
            materials={["pickupMagBodyMat"]}
          />
          <ViroBox
            position={[0, 0.01, 0]}
            width={0.05}
            height={0.032}
            length={0.08}
            materials={["pickupMagGlowMat"]}
          />
          <ViroBox
            position={[0, -0.078, 0]}
            width={0.056}
            height={0.016}
            length={0.088}
            materials={["pickupMagGlowMat"]}
          />
          <ViroOmniLight
            position={[0, 0.08, 0]}
            color="#2DD4BF"
            intensity={450}
            attenuationStartDistance={0.08}
            attenuationEndDistance={1.1}
          />
        </ViroNode>
      )}

      {/* Thick Stylized Volumetric AR Smoke Cloud (ViroParticleEmitter) */}
      {smokeActive && (
        <ViroNode key={`smoke-${smokeTriggerId}`} position={smokeCloudPos}>
          <ViroSphere
            position={[0, 0.18, 0]}
            radius={0.58}
            widthSegmentCount={10}
            heightSegmentCount={10}
            materials={["smokeCloudCoreMat"]}
          />
          <ViroSphere
            position={[-0.36, 0.08, 0.14]}
            radius={0.44}
            widthSegmentCount={8}
            heightSegmentCount={8}
            materials={["smokeCloudRimMat"]}
          />
          <ViroSphere
            position={[0.36, 0.12, -0.1]}
            radius={0.44}
            widthSegmentCount={8}
            heightSegmentCount={8}
            materials={["smokeCloudCoreMat"]}
          />
          <ViroParticleEmitter
            position={[0, 0, 0]}
            duration={6800}
            loop
            run
            fixedToEmitter={false}
            image={{
              source: SMOKE_IMAGE,
              width: 0.72,
              height: 0.72,
            }}
            spawnBehavior={{
              emissionRatePerSecond: [18, 26],
              particleLifetime: [1.5, 2.3],
              maxParticles: 64,
              emissionBurst: [{ time: 0, min: 14, max: 18, cycles: 1 }],
              spawnVolume: {
                shape: "sphere",
                params: [0.45],
                spawnOnSurface: false,
              },
            }}
            particleAppearance={{
              opacity: {
                initialRange: [0.68, 0.86],
                factor: "Time",
                interpolation: [{ interval: [0, 1], endValue: 0 }],
              },
              scale: {
                initialRange: [
                  [0.7, 0.7, 0.7],
                  [1.2, 1.2, 1.2],
                ],
                factor: "Time",
                interpolation: [
                  { interval: [0, 1], endValue: [1.7, 1.7, 1.7] },
                ],
              },
            }}
            particlePhysics={{
              velocity: {
                initialRange: [
                  [-0.25, 0.12, -0.25],
                  [0.25, 0.45, 0.25],
                ],
              },
            }}
          />
        </ViroNode>
      )}

      <ViroARCamera>
        <WeaponRig
          weaponId={appProps?.weaponId ?? "m4a1s"}
          isAiming={appProps?.isAiming ?? false}
          isReloading={appProps?.isReloading ?? false}
          isEmpty={appProps?.isEmpty ?? false}
          fireSequence={appProps?.fireSequence ?? 0}
          adsZoomOffset={appProps?.adsZoomOffset ?? 0.14}
        />
      </ViroARCamera>
    </ViroARScene>
  );
};

export default CombatARScene;
