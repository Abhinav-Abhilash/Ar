import type { WeaponId } from "../game-core/weapons";

type Vec3 = readonly [number, number, number];
export interface HandPose {
  readonly right: Vec3;
  readonly left: Vec3;
  readonly leftModel: "rifle" | "pistol";
}

/** Position offsets for hand_right.glb and hand_left_*.glb, relative to the weapon origin. Starting values: tune on device. */
export const HAND_POSES: Record<WeaponId, HandPose> = {
  glock18: { right: [0, 0.016, -0.08], left: [0, 0.0, 0.0], leftModel: "pistol" },
  usps: { right: [0, 0.016, -0.074], left: [0, 0.0, 0.006], leftModel: "pistol" },
  desertEagle: { right: [0, 0.014, -0.066], left: [0, -0.002, 0.014], leftModel: "pistol" },
  p90: { right: [0, -0.002, -0.086], left: [0, -0.038, 0.065], leftModel: "rifle" },
  mp5sd: { right: [0, 0.016, -0.026], left: [0, 0.002, -0.015], leftModel: "rifle" },
  spas12: { right: [0, 0.012, -0.026], left: [0, -0.023, -0.035], leftModel: "rifle" },
  aa12: { right: [0, 0.014, -0.016], left: [0, -0.002, 0.035], leftModel: "rifle" },
  famas: { right: [0, 0.018, -0.156], left: [0, 0.0, 0.045], leftModel: "rifle" },
  m4a1s: { right: [0, 0.0, 0.0], left: [0, 0.0, 0.0], leftModel: "rifle" },
  ak47: { right: [0, 0.012, -0.004], left: [0, -0.004, 0.025], leftModel: "rifle" },
  kar98k: { right: [0, 0.008, 0.004], left: [0, 0.004, 0.035], leftModel: "rifle" },
  awm: { right: [0, -0.012, 0.024], left: [0, -0.01, 0.065], leftModel: "rifle" },
  m249: { right: [0, 0.006, 0.024], left: [0, -0.01, -0.035], leftModel: "rifle" },
};
