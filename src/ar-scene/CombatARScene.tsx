import React, { useCallback, useRef } from "react";
import {
  ViroAmbientLight,
  ViroARCamera,
  ViroARScene,
  ViroDirectionalLight,
  ViroGameLoop,
} from "@reactvision/react-viro";
import type {
  ViroAnchor,
  ViroAnchorFoundMap,
  ViroAnchorUpdatedMap,
  ViroCameraARHitTest,
  ViroTrackingReason,
  ViroTrackingState,
} from "@reactvision/react-viro";
import type { ViroGameLoopUpdateEvent } from "@reactvision/react-viro/dist/components/ViroGameLoop";
import type { WeaponId } from "../game-core/weapons";
import { WeaponRig } from "./WeaponRig";

export const FLOOR_SCAN_REQUIRED_MS = 1500;
const FLOOR_HIT_GRACE_MS = 260;
const FLOOR_SCAN_COOLDOWN_MS = 800;

export interface CombatSceneAppProps {
  readonly weaponId: WeaponId;
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly fireSequence: number;
  readonly adsZoomOffset: number;
  readonly canScavengeAmmo: boolean;
  readonly onFloorScanProgress?: (scanning: boolean, progress: number) => void;
  readonly onFloorScanComplete?: () => void;
  readonly onTrackingChange?: (state: ViroTrackingState, reason: ViroTrackingReason) => void;
}

type CombatARSceneProps = {
  arSceneNavigator?: {
    viroAppProps?: CombatSceneAppProps;
  };
  sceneNavigator?: {
    viroAppProps?: CombatSceneAppProps;
  };
};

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

const CombatARScene = (props: CombatARSceneProps = {}): React.JSX.Element => {
  const appProps =
    props.arSceneNavigator?.viroAppProps ?? props.sceneNavigator?.viroAppProps;

  const floorPlanesRef = useRef<Map<string, ViroAnchor>>(new Map());
  const lastFloorHitAtMsRef = useRef<number>(0);
  const scanAccumMsRef = useRef<number>(0);
  const cooldownUntilMsRef = useRef<number>(0);
  const lastReportedScanningRef = useRef<boolean>(false);
  const lastReportedPctRef = useRef<number>(-1);

  const handleAnchorUpdate = useCallback(
    (anchor: ViroAnchorFoundMap | ViroAnchorUpdatedMap) => {
      if (isHorizontalFloorPlane(anchor)) {
        floorPlanesRef.current.set(anchor.anchorId, anchor);
      }
    },
    []
  );

  const handleAnchorRemoved = useCallback((anchor?: ViroAnchor) => {
    if (anchor?.anchorId) {
      floorPlanesRef.current.delete(anchor.anchorId);
    }
  }, []);

  const handleCameraARHitTest = useCallback((event: ViroCameraARHitTest) => {
    const forwardY = event.cameraOrientation.forward[1] ?? 0;
    const lookingAtFloorAngle = forwardY < -0.35;
    if (!lookingAtFloorAngle) {
      return;
    }

    const hasFloorHit = event.hitTestResults.some((result) =>
      FLOOR_HIT_TYPES.has(result.type)
    );
    const hasTrackedPlane = floorPlanesRef.current.size > 0;

    if (hasFloorHit && (hasTrackedPlane || event.hitTestResults.length > 0)) {
      lastFloorHitAtMsRef.current = Date.now();
    }
  }, []);

  const handleLoopUpdate = useCallback(
    ({ dt }: ViroGameLoopUpdateEvent) => {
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
        appProps.onFloorScanProgress?.(false, 0);
        appProps.onFloorScanComplete?.();
      }
    },
    [appProps]
  );

  return (
    <ViroARScene
      anchorDetectionTypes={["planesHorizontal"]}
      onAnchorFound={handleAnchorUpdate}
      onAnchorUpdated={handleAnchorUpdate}
      onAnchorRemoved={handleAnchorRemoved}
      onCameraARHitTest={handleCameraARHitTest}
      onTrackingUpdated={appProps?.onTrackingChange}
    >
      <ViroAmbientLight color="#ffffff" intensity={340} />
      <ViroDirectionalLight
        color="#e6eefc"
        intensity={520}
        direction={[-0.25, -1.0, -0.45]}
      />
      <ViroGameLoop onUpdate={handleLoopUpdate} />
      <ViroARCamera>
        <WeaponRig
          weaponId={appProps?.weaponId ?? "m4a1s"}
          isAiming={appProps?.isAiming ?? false}
          isReloading={appProps?.isReloading ?? false}
          fireSequence={appProps?.fireSequence ?? 0}
          adsZoomOffset={appProps?.adsZoomOffset ?? 0.14}
        />
      </ViroARCamera>
    </ViroARScene>
  );
};

export default CombatARScene;
