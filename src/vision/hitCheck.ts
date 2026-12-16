import { evaluateZoneDamage, HitZone, WeaponSpec } from "../game-core/weapons";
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
  readonly hitPointScreen: ScreenPoint | null;
  readonly targetSlotId: string | null;
}

function pointInBox(cx: number, cy: number, box: ScreenBoundingBox): boolean {
  return (
    cx >= box.x &&
    cx <= box.x + box.width &&
    cy >= box.y &&
    cy <= box.y + box.height
  );
}

function distanceToCenter(cx: number, cy: number, box: ScreenBoundingBox): number {
  const bx = box.x + box.width * 0.5;
  const by = box.y + box.height * 0.5;
  return Math.hypot(cx - bx, cy - by);
}

export function evaluateHitCheck(
  crosshair: ScreenPoint,
  trackedPeople: readonly TrackedPerson[],
  weapon: WeaponSpec
): HitCheckResult {
  const { x: cx, y: cy } = crosshair;
  let bestTarget: TrackedPerson | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const person of trackedPeople) {
    if (!pointInBox(cx, cy, person.screenBoundingBox)) {
      continue;
    }
    const dist = distanceToCenter(cx, cy, person.screenBoundingBox);
    if (dist < bestDist) {
      bestDist = dist;
      bestTarget = person;
    }
  }

  if (!bestTarget) {
    return {
      hit: false,
      zone: null,
      damage: 0,
      hitPointScreen: null,
      targetSlotId: null,
    };
  }

  const box = bestTarget.screenBoundingBox;
  const headshotCutoffY = box.y + box.height * HEADSHOT_ZONE_RATIO;
  const zone: HitZone = cy <= headshotCutoffY ? "HEADSHOT" : "BODY";
  const damage = evaluateZoneDamage(weapon, zone);

  return {
    hit: true,
    zone,
    damage,
    hitPointScreen: { x: cx, y: cy },
    targetSlotId: bestTarget.slotId,
  };
}
