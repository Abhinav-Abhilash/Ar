import type { ViroDetectedObject } from "@reactvision/react-viro";

export interface ScreenBoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface TrackedPerson {
  readonly slotId: string;
  readonly confidence: number;
  readonly screenBoundingBox: ScreenBoundingBox;
  readonly lastSeenAtMs: number;
}

export interface PersonTrackerOptions {
  /** Minimum YOLO confidence to accept a person detection. Default: 0.45. */
  readonly minConfidence?: number;
  /** EMA blend factor in (0, 1]. Higher = more responsive, lower = smoother. Default: 0.42. */
  readonly smoothingAlpha?: number;
  /** Maximum center-to-center distance (dp) for matching across frames. Default: 140. */
  readonly maxMatchDistanceDp?: number;
  /** Grace period (ms) before dropping a missed track to suppress single-frame flicker. Default: 200. */
  readonly staleTimeoutMs?: number;
}

interface InternalTrack {
  slotId: string;
  confidence: number;
  box: ScreenBoundingBox;
  lastSeenAtMs: number;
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

export class PersonTracker {
  private readonly minConfidence: number;
  private readonly smoothingAlpha: number;
  private readonly maxMatchDistanceDp: number;
  private readonly staleTimeoutMs: number;
  private tracks = new Map<string, InternalTrack>();
  private nextSlotNumber = 1;

  constructor(options: PersonTrackerOptions = {}) {
    this.minConfidence = options.minConfidence ?? 0.45;
    this.smoothingAlpha = options.smoothingAlpha ?? 0.42;
    this.maxMatchDistanceDp = options.maxMatchDistanceDp ?? 140;
    this.staleTimeoutMs = options.staleTimeoutMs ?? 200;
  }

  public update(
    detections: readonly ViroDetectedObject[],
    nowMs: number = Date.now()
  ): TrackedPerson[] {
    const candidates: { box: ScreenBoundingBox; confidence: number }[] = [];

    for (const det of detections) {
      if (det.label.trim().toLowerCase() !== "person") {
        continue;
      }
      if (det.confidence < this.minConfidence) {
        continue;
      }
      const sb = det.screenBoundingBox;
      if (!sb || sb.width <= 0 || sb.height <= 0) {
        continue;
      }
      candidates.push({
        box: {
          x: sb.x,
          y: sb.y,
          width: sb.width,
          height: sb.height,
        },
        confidence: det.confidence,
      });
    }

    // Build all valid (track, candidate) pairs and greedily match by closest screen distance
    // so tracks never swap identities based on raw YOLO array order.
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

    for (const pair of pairs) {
      if (matchedTracks.has(pair.trackId) || matchedCandidates.has(pair.candidateIdx)) {
        continue;
      }
      const track = this.tracks.get(pair.trackId);
      const candidate = candidates[pair.candidateIdx];
      if (!track) {
        continue;
      }

      track.box = smoothBox(track.box, candidate.box, this.smoothingAlpha);
      track.confidence = lerp(track.confidence, candidate.confidence, this.smoothingAlpha);
      track.lastSeenAtMs = nowMs;

      matchedTracks.add(pair.trackId);
      matchedCandidates.add(pair.candidateIdx);
    }

    // Prune tracks that stayed missing beyond the flicker-suppression window.
    for (const [slotId, track] of this.tracks.entries()) {
      if (!matchedTracks.has(slotId) && nowMs - track.lastSeenAtMs > this.staleTimeoutMs) {
        this.tracks.delete(slotId);
      }
    }

    // Allocate new stable slots for unmatched person detections.
    for (let i = 0; i < candidates.length; i += 1) {
      if (matchedCandidates.has(i)) {
        continue;
      }
      const slotId = `slot-${this.nextSlotNumber}`;
      this.nextSlotNumber += 1;
      this.tracks.set(slotId, {
        slotId,
        confidence: candidates[i].confidence,
        box: candidates[i].box,
        lastSeenAtMs: nowMs,
      });
    }

    return Array.from(this.tracks.values()).map((track) => ({
      slotId: track.slotId,
      confidence: track.confidence,
      screenBoundingBox: track.box,
      lastSeenAtMs: track.lastSeenAtMs,
    }));
  }

  public reset(): void {
    this.tracks.clear();
    this.nextSlotNumber = 1;
  }
}
