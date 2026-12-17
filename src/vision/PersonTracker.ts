import type { ViroDetectedObject } from "@reactvision/react-viro";

export interface ScreenBoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type TargetPosture =
  | "upright"
  | "crouched_or_curled"
  | "prone_horizontal"
  | "partial";

export type BodyPartKind = "head" | "torso" | "limb";

export interface TrackedPartBox {
  readonly kind: BodyPartKind;
  readonly label: string;
  readonly confidence: number;
  readonly box: ScreenBoundingBox;
}

export interface TrackedPerson {
  readonly slotId: string;
  readonly confidence: number;
  readonly screenBoundingBox: ScreenBoundingBox;
  readonly lastSeenAtMs: number;
  readonly posture: TargetPosture;
  /** Smoothed velocity in normalized screen units/sec. */
  readonly vx: number;
  readonly vy: number;
  /** Normalized screen speed hypot(vx, vy). */
  readonly speed: number;
  readonly isSprinting: boolean;
  readonly isPartialCover: boolean;
  readonly headBox: ScreenBoundingBox | null;
  readonly torsoBox: ScreenBoundingBox | null;
  readonly limbBoxes: readonly ScreenBoundingBox[];
}

export interface PersonTrackerOptions {
  /** Minimum YOLO confidence to accept a full person detection. Default: 0.45. */
  readonly minConfidence?: number;
  /** Minimum confidence for standalone/part detections. Default: 0.40. */
  readonly minPartConfidence?: number;
  /** EMA blend factor in (0, 1]. Higher = more responsive, lower = smoother. Default: 0.42. */
  readonly smoothingAlpha?: number;
  /** Maximum center-to-center distance (dp) for matching across frames. Default: 140. */
  readonly maxMatchDistanceDp?: number;
  /** Grace period (ms) before dropping a missed track to suppress single-frame flicker. Default: 200. */
  readonly staleTimeoutMs?: number;
  /** Lateral speed threshold (normalized screen units/sec) for sprinting. Default: 0.28. */
  readonly sprintSpeedThreshold?: number;
}

interface RawCandidate {
  box: ScreenBoundingBox;
  confidence: number;
  isPartialCover: boolean;
  headBox: ScreenBoundingBox | null;
  torsoBox: ScreenBoundingBox | null;
  limbBoxes: ScreenBoundingBox[];
}

interface InternalTrack {
  slotId: string;
  confidence: number;
  box: ScreenBoundingBox;
  lastSeenAtMs: number;
  isPartialCover: boolean;
  posture: TargetPosture;
  vx: number;
  vy: number;
  headBox: ScreenBoundingBox | null;
  torsoBox: ScreenBoundingBox | null;
  limbBoxes: ScreenBoundingBox[];
}

const HEAD_LABELS = new Set(["human head", "human face"]);
const TORSO_LABELS = new Set(["human torso"]);
const LIMB_LABELS = new Set(["human arm", "human leg"]);

export const PART_MIN_CONFIDENCE = 0.4;
export const DEFAULT_SPRINT_THRESHOLD_NORM = 0.28;

function classifyPartLabel(rawLabel: string): BodyPartKind | "person" | null {
  const norm = rawLabel.trim().toLowerCase();
  if (norm === "person") {
    return "person";
  }
  if (HEAD_LABELS.has(norm)) {
    return "head";
  }
  if (TORSO_LABELS.has(norm)) {
    return "torso";
  }
  if (LIMB_LABELS.has(norm)) {
    return "limb";
  }
  return null;
}

export function classifyPostureFromBox(
  box: ScreenBoundingBox,
  isPartialCover: boolean
): TargetPosture {
  if (isPartialCover) {
    return "partial";
  }
  const aspect = box.width / Math.max(1, box.height);
  if (aspect < 0.72) {
    return "upright";
  }
  if (aspect <= 1.25) {
    return "crouched_or_curled";
  }
  return "prone_horizontal";
}

function boxCenter(box: ScreenBoundingBox): { x: number; y: number } {
  return {
    x: box.x + box.width * 0.5,
    y: box.y + box.height * 0.5,
  };
}

function centerDistance(a: ScreenBoundingBox, b: ScreenBoundingBox): number {
  const ca = boxCenter(a);
  const cb = boxCenter(b);
  return Math.hypot(ca.x - cb.x, ca.y - cb.y);
}

function boxArea(box: ScreenBoundingBox): number {
  return Math.max(1, box.width * box.height);
}

function intersectionArea(a: ScreenBoundingBox, b: ScreenBoundingBox): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  if (x2 <= x1 || y2 <= y1) {
    return 0;
  }
  return (x2 - x1) * (y2 - y1);
}

function isPartInsideParent(
  part: ScreenBoundingBox,
  parent: ScreenBoundingBox
): number {
  const overlapRatio = intersectionArea(part, parent) / boxArea(part);
  if (overlapRatio >= 0.25) {
    return overlapRatio;
  }
  const pc = boxCenter(part);
  const slack = Math.max(18, Math.max(parent.width, parent.height) * 0.12);
  const insideExpanded =
    pc.x >= parent.x - slack &&
    pc.x <= parent.x + parent.width + slack &&
    pc.y >= parent.y - slack &&
    pc.y <= parent.y + parent.height + slack;
  return insideExpanded ? 0.15 : 0;
}

function lerp(prev: number, next: number, alpha: number): number {
  return prev + (next - prev) * alpha;
}

function smoothBox(
  prev: ScreenBoundingBox,
  next: ScreenBoundingBox,
  alpha: number
): ScreenBoundingBox {
  return {
    x: lerp(prev.x, next.x, alpha),
    y: lerp(prev.y, next.y, alpha),
    width: lerp(prev.width, next.width, alpha),
    height: lerp(prev.height, next.height, alpha),
  };
}

function smoothOptionalBox(
  prev: ScreenBoundingBox | null,
  next: ScreenBoundingBox | null,
  alpha: number
): ScreenBoundingBox | null {
  if (!next) {
    return null;
  }
  if (!prev) {
    return next;
  }
  return smoothBox(prev, next, alpha);
}

export class PersonTracker {
  private readonly minConfidence: number;
  private readonly minPartConfidence: number;
  private readonly smoothingAlpha: number;
  private readonly maxMatchDistanceDp: number;
  private readonly staleTimeoutMs: number;
  private readonly sprintSpeedThreshold: number;
  private tracks = new Map<string, InternalTrack>();
  private nextSlotNumber = 1;

  constructor(options: PersonTrackerOptions = {}) {
    this.minConfidence = options.minConfidence ?? 0.45;
    this.minPartConfidence = options.minPartConfidence ?? PART_MIN_CONFIDENCE;
    this.smoothingAlpha = options.smoothingAlpha ?? 0.42;
    this.maxMatchDistanceDp = options.maxMatchDistanceDp ?? 140;
    this.staleTimeoutMs = options.staleTimeoutMs ?? 200;
    this.sprintSpeedThreshold =
      options.sprintSpeedThreshold ?? DEFAULT_SPRINT_THRESHOLD_NORM;
  }

  public update(
    detections: readonly ViroDetectedObject[],
    nowMs: number = Date.now(),
    viewportWidth: number = 800,
    viewportHeight: number = 400
  ): TrackedPerson[] {
    const personCandidates: RawCandidate[] = [];
    const partDetections: TrackedPartBox[] = [];

    for (const det of detections) {
      const kind = classifyPartLabel(det.label);
      if (!kind) {
        continue;
      }
      const sb = det.screenBoundingBox;
      if (!sb || sb.width <= 0 || sb.height <= 0) {
        continue;
      }
      const box: ScreenBoundingBox = {
        x: sb.x,
        y: sb.y,
        width: sb.width,
        height: sb.height,
      };

      if (kind === "person") {
        if (det.confidence < this.minConfidence) {
          continue;
        }
        personCandidates.push({
          box,
          confidence: det.confidence,
          isPartialCover: false,
          headBox: null,
          torsoBox: null,
          limbBoxes: [],
        });
      } else {
        if (det.confidence < this.minPartConfidence) {
          continue;
        }
        partDetections.push({
          kind,
          label: det.label.trim().toLowerCase(),
          confidence: det.confidence,
          box,
        });
      }
    }

    // Associate part boxes with parent "person" detections by screen overlap.
    // Orphan parts become standalone partial-cover targets.
    const orphanParts: TrackedPartBox[] = [];
    for (const part of partDetections) {
      let bestParent: RawCandidate | null = null;
      let bestOverlap = 0;

      for (const parent of personCandidates) {
        const score = isPartInsideParent(part.box, parent.box);
        if (score > bestOverlap) {
          bestOverlap = score;
          bestParent = parent;
        }
      }

      if (bestParent) {
        if (part.kind === "head") {
          if (!bestParent.headBox || part.box.width * part.box.height > boxArea(bestParent.headBox)) {
            bestParent.headBox = part.box;
          }
        } else if (part.kind === "torso") {
          if (!bestParent.torsoBox || boxArea(part.box) > boxArea(bestParent.torsoBox)) {
            bestParent.torsoBox = part.box;
          }
        } else {
          bestParent.limbBoxes.push(part.box);
        }
      } else if (part.kind === "head" || part.kind === "limb" || part.kind === "torso") {
        orphanParts.push(part);
      }
    }

    const candidates: RawCandidate[] = [...personCandidates];
    for (const orphan of orphanParts) {
      candidates.push({
        box: orphan.box,
        confidence: orphan.confidence,
        isPartialCover: true,
        headBox: orphan.kind === "head" ? orphan.box : null,
        torsoBox: orphan.kind === "torso" ? orphan.box : null,
        limbBoxes: orphan.kind === "limb" ? [orphan.box] : [],
      });
    }

    // Match existing tracks by closest screen distance so tracks never swap by array order.
    const existingTracks = Array.from(this.tracks.values());
    const pairs: {
      trackId: string;
      candidateIdx: number;
      distance: number;
    }[] = [];

    for (const track of existingTracks) {
      const dynamicMaxDist = Math.max(
        this.maxMatchDistanceDp,
        Math.max(track.box.width, track.box.height) * 0.65
      );
      for (let i = 0; i < candidates.length; i += 1) {
        const distance = centerDistance(track.box, candidates[i].box);
        if (distance <= dynamicMaxDist) {
          pairs.push({ trackId: track.slotId, candidateIdx: i, distance });
        }
      }
    }

    pairs.sort((a, b) => a.distance - b.distance);

    const matchedTracks = new Set<string>();
    const matchedCandidates = new Set<number>();
    const vpW = Math.max(1, viewportWidth);
    const vpH = Math.max(1, viewportHeight);

    for (const pair of pairs) {
      if (matchedTracks.has(pair.trackId) || matchedCandidates.has(pair.candidateIdx)) {
        continue;
      }
      const track = this.tracks.get(pair.trackId);
      const candidate = candidates[pair.candidateIdx];
      if (!track) {
        continue;
      }

      const prevCenter = boxCenter(track.box);
      const smoothedBox = smoothBox(track.box, candidate.box, this.smoothingAlpha);
      const nextCenter = boxCenter(smoothedBox);
      const dtSec = (nowMs - track.lastSeenAtMs) / 1000;

      let nextVx = track.vx;
      let nextVy = track.vy;
      if (dtSec > 0.008 && dtSec <= 0.6) {
        const rawVxNorm = (nextCenter.x - prevCenter.x) / vpW / dtSec;
        const rawVyNorm = (nextCenter.y - prevCenter.y) / vpH / dtSec;
        const clampedVx = Math.max(-2.5, Math.min(2.5, rawVxNorm));
        const clampedVy = Math.max(-2.5, Math.min(2.5, rawVyNorm));
        nextVx = lerp(track.vx, clampedVx, 0.45);
        nextVy = lerp(track.vy, clampedVy, 0.45);
      } else if (dtSec > 0.6) {
        nextVx = 0;
        nextVy = 0;
      }

      track.box = smoothedBox;
      track.confidence = lerp(
        track.confidence,
        candidate.confidence,
        this.smoothingAlpha
      );
      track.lastSeenAtMs = nowMs;
      track.isPartialCover = candidate.isPartialCover;
      track.posture = classifyPostureFromBox(
        smoothedBox,
        candidate.isPartialCover
      );
      track.vx = nextVx;
      track.vy = nextVy;
      track.headBox = smoothOptionalBox(
        track.headBox,
        candidate.headBox,
        this.smoothingAlpha
      );
      track.torsoBox = smoothOptionalBox(
        track.torsoBox,
        candidate.torsoBox,
        this.smoothingAlpha
      );
      track.limbBoxes = candidate.limbBoxes;

      matchedTracks.add(pair.trackId);
      matchedCandidates.add(pair.candidateIdx);
    }

    // Prune stale tracks; decay velocity slightly for active missed-1-frame tracks.
    for (const [slotId, track] of this.tracks.entries()) {
      if (!matchedTracks.has(slotId)) {
        if (nowMs - track.lastSeenAtMs > this.staleTimeoutMs) {
          this.tracks.delete(slotId);
        } else {
          track.vx *= 0.85;
          track.vy *= 0.85;
        }
      }
    }

    // Allocate new stable slots for unmatched detections.
    for (let i = 0; i < candidates.length; i += 1) {
      if (matchedCandidates.has(i)) {
        continue;
      }
      const cand = candidates[i];
      const slotId = `slot-${this.nextSlotNumber}`;
      this.nextSlotNumber += 1;
      this.tracks.set(slotId, {
        slotId,
        confidence: cand.confidence,
        box: cand.box,
        lastSeenAtMs: nowMs,
        isPartialCover: cand.isPartialCover,
        posture: classifyPostureFromBox(cand.box, cand.isPartialCover),
        vx: 0,
        vy: 0,
        headBox: cand.headBox,
        torsoBox: cand.torsoBox,
        limbBoxes: cand.limbBoxes,
      });
    }

    return Array.from(this.tracks.values()).map((track) => {
      const speed = Math.hypot(track.vx, track.vy);
      return {
        slotId: track.slotId,
        confidence: track.confidence,
        screenBoundingBox: track.box,
        lastSeenAtMs: track.lastSeenAtMs,
        posture: track.posture,
        vx: track.vx,
        vy: track.vy,
        speed,
        isSprinting: speed >= this.sprintSpeedThreshold,
        isPartialCover: track.isPartialCover,
        headBox: track.headBox,
        torsoBox: track.torsoBox,
        limbBoxes: track.limbBoxes,
      };
    });
  }

  public reset(): void {
    this.tracks.clear();
    this.nextSlotNumber = 1;
  }
}
