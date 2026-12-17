import {
  BALLISTIC_GAMEPLAY_SCALE,
  evaluateZoneDamage,
  HitZone,
  RangeBand,
  WeaponSpec,
} from "../game-core/weapons";
import type {
  ScreenBoundingBox,
  TargetPosture,
  TrackedPerson,
} from "./PersonTracker";

export const HEADSHOT_ZONE_RATIO = 0.22;
export const CROUCH_HEADSHOT_ZONE_RATIO = 0.3;
export const DEPTH_COVER_THRESHOLD_METERS = 0.35;
export const SPRINT_TRAILING_GRAZE_RATIO = 0.18;

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface HeadOval {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

export interface BodyEllipse {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

export interface AnatomicalShapes {
  readonly headOval: HeadOval | null;
  readonly torsoPolygon: readonly ScreenPoint[];
  readonly proneBodyOval: BodyEllipse | null;
  readonly limbBoxes: readonly ScreenBoundingBox[];
}

export interface DepthCoverSample {
  readonly blocked: boolean;
  readonly crosshairDepthMeters: number | null;
  readonly targetMedianDepthMeters: number | null;
  readonly worldHitPosition: readonly [number, number, number] | null;
}

export interface HitCheckResult {
  readonly hit: boolean;
  readonly zone: HitZone | null;
  readonly damage: number;
  readonly rangeBand: RangeBand | null;
  readonly distanceMeters: number | null;
  readonly travelSec: number;
  readonly hitPointScreen: ScreenPoint | null;
  readonly targetSlotId: string | null;
  readonly targetBox: ScreenBoundingBox | null;
  readonly posture: TargetPosture | null;
  readonly whiffedBehindSprint?: boolean;
}

export interface EvaluateHitOptions {
  readonly viewportWidth?: number;
  readonly targetDepthMeters?: ReadonlyMap<string, number>;
}

/** Priority 1: Real AR Depth meters classification (< 5m CLOSE, 5-13m MID, > 13m LONG). */
export function classifyRangeBandFromMeters(distanceMeters: number): RangeBand {
  if (distanceMeters < 5) {
    return "close";
  }
  if (distanceMeters <= 13) {
    return "mid";
  }
  return "long";
}

/** Priority 2: Posture-invariant fallback distance from longest axis or head box width. */
export function estimateNonDepthDistanceMeters(
  person: Pick<
    TrackedPerson,
    "screenBoundingBox" | "headBox" | "posture"
  >,
  viewportHeight: number
): number {
  const vh = Math.max(1, viewportHeight);
  if (person.headBox) {
    const headRatio = Math.max(person.headBox.width, person.headBox.height) / vh;
    return Math.max(1, Math.min(30, 0.21 / Math.max(0.007, headRatio)));
  }

  const box = person.screenBoundingBox;
  const maxAxis = Math.max(box.width, box.height);
  const axisRatio = maxAxis / vh;

  if (person.posture === "partial") {
    return Math.max(1, Math.min(25, 0.78 / Math.max(0.02, axisRatio)));
  }
  if (person.posture === "crouched_or_curled") {
    return Math.max(1, Math.min(30, 1.45 / Math.max(0.04, axisRatio)));
  }
  // upright or prone_horizontal both have ~1.7m longest body axis
  return Math.max(1, Math.min(30, 1.95 / Math.max(0.05, axisRatio)));
}

export function estimateRangeBand(
  personBoxHeight: number,
  viewportHeight: number,
  depthMeters?: number | null
): RangeBand {
  if (typeof depthMeters === "number" && Number.isFinite(depthMeters) && depthMeters > 0) {
    return classifyRangeBandFromMeters(depthMeters);
  }
  const ratio = personBoxHeight / Math.max(1, viewportHeight);
  const approxMeters = 1.95 / Math.max(0.05, ratio);
  return classifyRangeBandFromMeters(approxMeters);
}

function shiftBox(
  box: ScreenBoundingBox,
  dx: number,
  dy: number
): ScreenBoundingBox {
  return {
    x: box.x + dx,
    y: box.y + dy,
    width: box.width,
    height: box.height,
  };
}

function boxToPolygon(box: ScreenBoundingBox): ScreenPoint[] {
  return [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x + box.width, y: box.y + box.height },
    { x: box.x, y: box.y + box.height },
  ];
}

export function getAnatomicalShapes(
  box: ScreenBoundingBox,
  posture: TargetPosture = "upright",
  parts?: {
    readonly headBox?: ScreenBoundingBox | null;
    readonly torsoBox?: ScreenBoundingBox | null;
    readonly limbBoxes?: readonly ScreenBoundingBox[];
  }
): AnatomicalShapes {
  const x = box.x;
  const y = box.y;
  const w = Math.max(1, box.width);
  const h = Math.max(1, box.height);
  const limbBoxes = parts?.limbBoxes ?? [];

  let headOval: HeadOval | null = null;
  if (parts?.headBox) {
    headOval = {
      cx: parts.headBox.x + parts.headBox.width * 0.5,
      cy: parts.headBox.y + parts.headBox.height * 0.5,
      rx: Math.max(4, parts.headBox.width * 0.44),
      ry: Math.max(4, parts.headBox.height * 0.46),
    };
  } else if (posture === "upright") {
    headOval = {
      cx: x + w * 0.5,
      cy: y + h * (HEADSHOT_ZONE_RATIO * 0.5),
      rx: Math.max(4, w * 0.22),
      ry: Math.max(4, h * (HEADSHOT_ZONE_RATIO * 0.5)),
    };
  } else if (posture === "crouched_or_curled") {
    headOval = {
      cx: x + w * 0.5,
      cy: y + h * (CROUCH_HEADSHOT_ZONE_RATIO * 0.5),
      rx: Math.max(5, w * 0.24),
      ry: Math.max(5, h * (CROUCH_HEADSHOT_ZONE_RATIO * 0.5)),
    };
  }
  // Note: "prone_horizontal" and orphan "partial" limbs intentionally have NO invented top-22% headOval.

  if (posture === "partial") {
    const torsoPolygon = parts?.torsoBox ? boxToPolygon(parts.torsoBox) : [];
    return {
      headOval,
      torsoPolygon,
      proneBodyOval: null,
      limbBoxes,
    };
  }

  if (posture === "prone_horizontal") {
    const torsoPolygon = parts?.torsoBox ? boxToPolygon(parts.torsoBox) : [];
    const proneBodyOval: BodyEllipse | null = parts?.torsoBox
      ? null
      : {
          cx: x + w * 0.5,
          cy: y + h * 0.5,
          rx: Math.max(6, w * 0.45),
          ry: Math.max(6, h * 0.36),
        };
    return {
      headOval,
      torsoPolygon,
      proneBodyOval,
      limbBoxes,
    };
  }

  if (posture === "crouched_or_curled") {
    const torsoPolygon: ScreenPoint[] = parts?.torsoBox
      ? boxToPolygon(parts.torsoBox)
      : [
          { x: x + w * 0.08, y: y + h * 0.24 },
          { x: x + w * 0.92, y: y + h * 0.24 },
          { x: x + w * 0.92, y: y + h * 0.72 },
          { x: x + w * 0.84, y: y + h },
          { x: x + w * 0.16, y: y + h },
          { x: x + w * 0.08, y: y + h * 0.72 },
        ];
    return {
      headOval,
      torsoPolygon,
      proneBodyOval: null,
      limbBoxes,
    };
  }

  // Default "upright" tapered torso/legs polygon inset ~12% from outer edges
  const torsoPolygon: ScreenPoint[] = parts?.torsoBox
    ? boxToPolygon(parts.torsoBox)
    : [
        { x: x + w * 0.12, y: y + h * HEADSHOT_ZONE_RATIO },
        { x: x + w * 0.88, y: y + h * HEADSHOT_ZONE_RATIO },
        { x: x + w * 0.86, y: y + h * 0.58 },
        { x: x + w * 0.8, y: y + h },
        { x: x + w * 0.2, y: y + h },
        { x: x + w * 0.14, y: y + h * 0.58 },
      ];

  return {
    headOval,
    torsoPolygon,
    proneBodyOval: null,
    limbBoxes,
  };
}

function distanceToEllipse(
  px: number,
  py: number,
  oval: { cx: number; cy: number; rx: number; ry: number }
): { distance: number; closest: ScreenPoint; inside: boolean } {
  const dx = px - oval.cx;
  const dy = py - oval.cy;
  const norm =
    (dx * dx) / (oval.rx * oval.rx) + (dy * dy) / (oval.ry * oval.ry);
  if (norm <= 1) {
    return {
      distance: 0,
      closest: { x: px, y: py },
      inside: true,
    };
  }

  const angle = Math.atan2(dy / oval.ry, dx / oval.rx);
  const bx = oval.cx + oval.rx * Math.cos(angle);
  const by = oval.cy + oval.ry * Math.sin(angle);
  return {
    distance: Math.hypot(px - bx, py - by),
    closest: { x: bx, y: by },
    inside: false,
  };
}

function isPointInPolygon(
  px: number,
  py: number,
  polygon: readonly ScreenPoint[]
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-6) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): ScreenPoint {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    return { x: ax, y: ay };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return {
    x: ax + t * abx,
    y: ay + t * aby,
  };
}

function distanceToPolygon(
  px: number,
  py: number,
  polygon: readonly ScreenPoint[]
): { distance: number; closest: ScreenPoint; inside: boolean } {
  if (polygon.length === 0) {
    return {
      distance: Number.POSITIVE_INFINITY,
      closest: { x: px, y: py },
      inside: false,
    };
  }
  if (isPointInPolygon(px, py, polygon)) {
    return {
      distance: 0,
      closest: { x: px, y: py },
      inside: true,
    };
  }

  let bestDist = Number.POSITIVE_INFINITY;
  let bestPoint: ScreenPoint = polygon[0];

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const candidate = closestPointOnSegment(px, py, a.x, a.y, b.x, b.y);
    const dist = Math.hypot(px - candidate.x, py - candidate.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestPoint = candidate;
    }
  }

  return {
    distance: bestDist,
    closest: bestPoint,
    inside: false,
  };
}

function distanceToBox(
  px: number,
  py: number,
  box: ScreenBoundingBox
): { distance: number; closest: ScreenPoint; inside: boolean } {
  const inside =
    px >= box.x &&
    px <= box.x + box.width &&
    py >= box.y &&
    py <= box.y + box.height;
  const closest = {
    x: Math.max(box.x, Math.min(box.x + box.width, px)),
    y: Math.max(box.y, Math.min(box.y + box.height, py)),
  };
  return {
    distance: inside ? 0 : Math.hypot(px - closest.x, py - closest.y),
    closest,
    inside,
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

/** True when hitPoint lands on the trailing 18% edge opposite a sprinting target's velocity. */
function isTrailingSprintGraze(
  hitPoint: ScreenPoint,
  shiftedBox: ScreenBoundingBox,
  vxPx: number,
  vyPx: number
): boolean {
  const speedPx = Math.hypot(vxPx, vyPx);
  if (speedPx <= 1) {
    return false;
  }
  const ux = vxPx / speedPx;
  const uy = vyPx / speedPx;

  const corners: [number, number][] = [
    [shiftedBox.x, shiftedBox.y],
    [shiftedBox.x + shiftedBox.width, shiftedBox.y],
    [shiftedBox.x, shiftedBox.y + shiftedBox.height],
    [shiftedBox.x + shiftedBox.width, shiftedBox.y + shiftedBox.height],
  ];

  let minProj = Number.POSITIVE_INFINITY;
  let maxProj = Number.NEGATIVE_INFINITY;
  for (const [cx, cy] of corners) {
    const proj = cx * ux + cy * uy;
    if (proj < minProj) {
      minProj = proj;
    }
    if (proj > maxProj) {
      maxProj = proj;
    }
  }

  const hitProj = hitPoint.x * ux + hitPoint.y * uy;
  const norm = (hitProj - minProj) / Math.max(1, maxProj - minProj);
  return norm <= SPRINT_TRAILING_GRAZE_RATIO;
}

export function evaluateHitCheck(
  shotPoint: ScreenPoint,
  trackedPeople: readonly TrackedPerson[],
  weapon: WeaponSpec,
  viewportHeight: number,
  options?: EvaluateHitOptions
): HitCheckResult {
  const { x: rx, y: ry } = shotPoint;
  const coneRadius = Math.max(0, weapon.hitConeRadius);
  const vpWidth = Math.max(1, options?.viewportWidth ?? viewportHeight * 2);

  let bestTarget: TrackedPerson | null = null;
  let bestHitPoint: ScreenPoint | null = null;
  let bestZone: HitZone | null = null;
  let bestDistanceMeters = 0;
  let bestTravelSec = 0;
  let bestShiftedBox: ScreenBoundingBox | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  let whiffedBehindSprint = false;

  for (const person of trackedPeople) {
    const depthMeters = options?.targetDepthMeters?.get(person.slotId);
    const distanceMeters =
      typeof depthMeters === "number" && Number.isFinite(depthMeters) && depthMeters > 0
        ? depthMeters
        : estimateNonDepthDistanceMeters(person, viewportHeight);

    const travelSec =
      (distanceMeters / Math.max(1, weapon.bulletSpeedMps)) *
      BALLISTIC_GAMEPLAY_SCALE;

    const vxPx = person.vx * vpWidth;
    const vyPx = person.vy * viewportHeight;
    const leadDx = vxPx * travelSec;
    const leadDy = vyPx * travelSec;

    const shiftedBox = shiftBox(person.screenBoundingBox, leadDx, leadDy);
    const shiftedHeadBox = person.headBox
      ? shiftBox(person.headBox, leadDx, leadDy)
      : null;
    const shiftedTorsoBox = person.torsoBox
      ? shiftBox(person.torsoBox, leadDx, leadDy)
      : null;
    const shiftedLimbs = person.limbBoxes.map((lb) =>
      shiftBox(lb, leadDx, leadDy)
    );

    const shapes = getAnatomicalShapes(shiftedBox, person.posture, {
      headBox: shiftedHeadBox,
      torsoBox: shiftedTorsoBox,
      limbBoxes: shiftedLimbs,
    });

    // Priority 1 -> HEAD -> BODY -> LIMB
    const headMatch = shapes.headOval
      ? distanceToEllipse(rx, ry, shapes.headOval)
      : null;

    const torsoPolyMatch =
      shapes.torsoPolygon.length >= 3
        ? distanceToPolygon(rx, ry, shapes.torsoPolygon)
        : null;
    const proneOvalMatch = shapes.proneBodyOval
      ? distanceToEllipse(rx, ry, shapes.proneBodyOval)
      : null;
    const bodyMatch =
      torsoPolyMatch && proneOvalMatch
        ? torsoPolyMatch.distance <= proneOvalMatch.distance
          ? torsoPolyMatch
          : proneOvalMatch
        : torsoPolyMatch ?? proneOvalMatch;

    let bestLimbMatch: {
      distance: number;
      closest: ScreenPoint;
      inside: boolean;
    } | null = null;
    for (const lb of shapes.limbBoxes) {
      const m = distanceToBox(rx, ry, lb);
      if (!bestLimbMatch || m.distance < bestLimbMatch.distance) {
        bestLimbMatch = m;
      }
    }

    let chosenZone: HitZone | null = null;
    let chosenMatch: { distance: number; closest: ScreenPoint } | null = null;

    if (headMatch && (headMatch.inside || headMatch.distance <= coneRadius)) {
      // If both head & body inside, prefer HEAD; if only cone-margin, pick closer
      if (
        headMatch.inside ||
        !bodyMatch ||
        headMatch.distance <= bodyMatch.distance
      ) {
        chosenZone = "HEADSHOT";
        chosenMatch = headMatch;
      }
    }

    if (
      !chosenZone &&
      bodyMatch &&
      (bodyMatch.inside || bodyMatch.distance <= coneRadius)
    ) {
      chosenZone =
        person.isSprinting &&
        isTrailingSprintGraze(bodyMatch.closest, shiftedBox, vxPx, vyPx)
          ? "GRAZE"
          : "BODY";
      chosenMatch = bodyMatch;
    }

    if (
      !chosenZone &&
      bestLimbMatch &&
      (bestLimbMatch.inside || bestLimbMatch.distance <= coneRadius)
    ) {
      chosenZone = "LIMB";
      chosenMatch = bestLimbMatch;
    }

    if (!chosenZone || !chosenMatch) {
      // Check if unshifted box would have hit, meaning the shooter aimed behind a sprinting target!
      if (person.isSprinting && Math.hypot(leadDx, leadDy) > 3) {
        const unshiftedShapes = getAnatomicalShapes(
          person.screenBoundingBox,
          person.posture,
          {
            headBox: person.headBox,
            torsoBox: person.torsoBox,
            limbBoxes: person.limbBoxes,
          }
        );
        const unshiftedHit =
          (unshiftedShapes.headOval &&
            distanceToEllipse(rx, ry, unshiftedShapes.headOval).distance <=
              coneRadius) ||
          (unshiftedShapes.torsoPolygon.length >= 3 &&
            distanceToPolygon(rx, ry, unshiftedShapes.torsoPolygon).distance <=
              coneRadius) ||
          (unshiftedShapes.proneBodyOval &&
            distanceToEllipse(rx, ry, unshiftedShapes.proneBodyOval).distance <=
              coneRadius);
        if (unshiftedHit) {
          whiffedBehindSprint = true;
        }
      }
      continue;
    }

    const centerDist = distanceToCenter(rx, ry, shiftedBox);
    const score = chosenMatch.distance * 10 + centerDist;
    if (score < bestScore) {
      bestScore = score;
      bestTarget = person;
      bestHitPoint = chosenMatch.closest;
      bestZone = chosenZone;
      bestDistanceMeters = distanceMeters;
      bestTravelSec = travelSec;
      bestShiftedBox = shiftedBox;
    }
  }

  if (!bestTarget || !bestHitPoint || !bestZone || !bestShiftedBox) {
    return {
      hit: false,
      zone: null,
      damage: 0,
      rangeBand: null,
      distanceMeters: null,
      travelSec: 0,
      hitPointScreen: null,
      targetSlotId: null,
      targetBox: null,
      posture: null,
      whiffedBehindSprint,
    };
  }

  const rangeBand = classifyRangeBandFromMeters(bestDistanceMeters);
  const damage = evaluateZoneDamage(weapon, bestZone, rangeBand);

  return {
    hit: true,
    zone: bestZone,
    damage,
    rangeBand,
    distanceMeters: bestDistanceMeters,
    travelSec: bestTravelSec,
    hitPointScreen: bestHitPoint,
    targetSlotId: bestTarget.slotId,
    targetBox: bestShiftedBox,
    posture: bestTarget.posture,
    whiffedBehindSprint: false,
  };
}

export function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) * 0.5;
}

export function evaluateDepthOcclusion(
  crosshairDepthMeters: number | null,
  targetSampleDepths: readonly number[],
  worldHitPosition: readonly [number, number, number] | null = null
): DepthCoverSample {
  const targetMedianDepthMeters = computeMedian(targetSampleDepths);
  if (
    crosshairDepthMeters === null ||
    targetMedianDepthMeters === null ||
    !Number.isFinite(crosshairDepthMeters) ||
    !Number.isFinite(targetMedianDepthMeters)
  ) {
    return {
      blocked: false,
      crosshairDepthMeters,
      targetMedianDepthMeters,
      worldHitPosition,
    };
  }

  const blocked =
    crosshairDepthMeters < targetMedianDepthMeters - DEPTH_COVER_THRESHOLD_METERS;

  return {
    blocked,
    crosshairDepthMeters,
    targetMedianDepthMeters,
    worldHitPosition,
  };
}
