import {
  evaluateZoneDamage,
  HitZone,
  RangeBand,
  WeaponSpec,
} from "../game-core/weapons";
import type { ScreenBoundingBox, TrackedPerson } from "./PersonTracker";

export const HEADSHOT_ZONE_RATIO = 0.22;

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface HitCheckResult {
  readonly hit: boolean;
  readonly zone: HitZone | null;
  readonly damage: number;
  readonly rangeBand: RangeBand | null;
  readonly hitPointScreen: ScreenPoint | null;
  readonly targetSlotId: string | null;
}

export function estimateRangeBand(
  personBoxHeight: number,
  viewportHeight: number
): RangeBand {
  const ratio = personBoxHeight / Math.max(1, viewportHeight);
  if (ratio > 0.55) {
    return "close";
  }
  if (ratio >= 0.28) {
    return "mid";
  }
  return "long";
}

function clampToBox(
  cx: number,
  cy: number,
  box: ScreenBoundingBox
): ScreenPoint {
  return {
    x: Math.max(box.x, Math.min(box.x + box.width, cx)),
    y: Math.max(box.y, Math.min(box.y + box.height, cy)),
  };
}

function distanceToBox(
  cx: number,
  cy: number,
  box: ScreenBoundingBox
): { distance: number; closest: ScreenPoint } {
  const closest = clampToBox(cx, cy, box);
  return {
    distance: Math.hypot(cx - closest.x, cy - closest.y),
    closest,
  };
}

function distanceToCenter(
  cx: number,
  cy: number,
  box: ScreenBoundingBox
): number {
  const bx = box.x + box.width * 0.5;
  const by = box.y + box.height * 0.5;
  return Math.hypot(cx - bx, cy - by);
}

export function evaluateHitCheck(
  recoiledReticle: ScreenPoint,
  trackedPeople: readonly TrackedPerson[],
  weapon: WeaponSpec,
  viewportHeight: number
): HitCheckResult {
  const { x: rx, y: ry } = recoiledReticle;
  const coneRadius = Math.max(0, weapon.hitConeRadius);

  let bestTarget: TrackedPerson | null = null;
  let bestHitPoint: ScreenPoint | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const person of trackedPeople) {
    const { distance, closest } = distanceToBox(
      rx,
      ry,
      person.screenBoundingBox
    );
    if (distance > coneRadius) {
      continue;
    }
    const centerDist = distanceToCenter(rx, ry, person.screenBoundingBox);
    const score = distance * 10 + centerDist;
    if (score < bestScore) {
      bestScore = score;
      bestTarget = person;
      bestHitPoint = closest;
    }
  }

  if (!bestTarget || !bestHitPoint) {
    return {
      hit: false,
      zone: null,
      damage: 0,
      rangeBand: null,
      hitPointScreen: null,
      targetSlotId: null,
    };
  }

  const box = bestTarget.screenBoundingBox;
  const headshotCutoffY = box.y + box.height * HEADSHOT_ZONE_RATIO;
  const zone: HitZone =
    bestHitPoint.y <= headshotCutoffY && ry <= headshotCutoffY + coneRadius * 0.35
      ? "HEADSHOT"
      : "BODY";

  const rangeBand = estimateRangeBand(box.height, viewportHeight);
  const damage = evaluateZoneDamage(weapon, zone, rangeBand);

  return {
    hit: true,
    zone,
    damage,
    rangeBand,
    hitPointScreen: bestHitPoint,
    targetSlotId: bestTarget.slotId,
  };
}
