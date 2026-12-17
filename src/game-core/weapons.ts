export type WeaponId =
  | "glock18"
  | "desertEagle"
  | "usps"
  | "p90"
  | "mp5sd"
  | "spas12"
  | "aa12"
  | "famas"
  | "m4a1s"
  | "ak47"
  | "kar98k"
  | "awm"
  | "m249";

export type ShieldId = "lightShield" | "heavyShield";

export type WeaponCategory =
  | "sidearm"
  | "smg"
  | "shotgun"
  | "rifle"
  | "sniper"
  | "heavy";

export type FireMode = "semi" | "burst" | "auto";

export type RangeBand = "close" | "mid" | "long";

export type HitZone = "HEADSHOT" | "BODY" | "LIMB" | "GRAZE";

export const DEFAULT_LIMB_MULTIPLIER = 0.65;
export const GRAZE_DAMAGE_MULTIPLIER = 0.6;
export const BALLISTIC_GAMEPLAY_SCALE = 3.5;

export type ScopeType =
  | "micro_dot"
  | "high_vis_irons"
  | "tritium_irons"
  | "open_reflex"
  | "square_holo"
  | "ghost_ring"
  | "wide_reflex"
  | "acog_2x"
  | "red_dot_holo"
  | "raised_red_dot"
  | "scope_2_5x"
  | "scope_4x"
  | "wide_holo";

export interface RangeMultipliers {
  readonly close: number;
  readonly mid: number;
  readonly long: number;
}

export interface WeaponSpec {
  readonly id: WeaponId;
  readonly name: string;
  readonly category: WeaponCategory;
  readonly fireMode: FireMode;
  readonly rpm: number;
  readonly magSize: number;
  readonly reserveMax: number;
  readonly reloadMs: number;
  readonly bodyDamage: number;
  readonly headshotDamage: number;
  readonly recoilKickY: number;
  readonly recoilSpreadX: number;
  readonly recoilRecoveryPerSec: number;
  readonly adsRecoilMultiplier: number;
  readonly rangeMultipliers: RangeMultipliers;
  readonly hitConeRadius: number;
  readonly bulletSpeedMps: number;
  readonly moveBloomMultiplier: number;
  readonly limbMultiplier: number;
  readonly scopeType: ScopeType;
  readonly scopeLabel: string;
  readonly optimalRangeLabel: string;
  readonly muzzleColor: string;
  readonly cost: number;
  readonly adsZoomOffset: number;
  readonly burstCount?: number;
}

export interface ShieldSpec {
  readonly id: ShieldId;
  readonly name: string;
  readonly shieldHp: number;
  readonly absorptionRate: number;
  readonly cost: number;
  readonly description: string;
}

export const FREE_PLAY_MODE = true;

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  glock18: {
    id: "glock18",
    name: "Glock-18",
    category: "sidearm",
    fireMode: "auto",
    rpm: 700,
    magSize: 20,
    reserveMax: 80,
    reloadMs: 1250,
    bodyDamage: 18,
    headshotDamage: 38,
    recoilKickY: 10.5,
    recoilSpreadX: 6.5,
    recoilRecoveryPerSec: 38,
    adsRecoilMultiplier: 0.65,
    rangeMultipliers: { close: 1.0, mid: 0.78, long: 0.55 },
    hitConeRadius: 8,
    bulletSpeedMps: 330,
    moveBloomMultiplier: 8.5,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "micro_dot",
    scopeLabel: "Micro Dot",
    optimalRangeLabel: "SHORT",
    muzzleColor: "#2DD4BF",
    cost: 0,
    adsZoomOffset: 0.08,
  },
  desertEagle: {
    id: "desertEagle",
    name: "Desert Eagle",
    category: "sidearm",
    fireMode: "semi",
    rpm: 145,
    magSize: 7,
    reserveMax: 28,
    reloadMs: 1550,
    bodyDamage: 58,
    headshotDamage: 160,
    recoilKickY: 30,
    recoilSpreadX: 7,
    recoilRecoveryPerSec: 46,
    adsRecoilMultiplier: 0.62,
    rangeMultipliers: { close: 1.0, mid: 0.96, long: 0.88 },
    hitConeRadius: 4,
    bulletSpeedMps: 450,
    moveBloomMultiplier: 28,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "high_vis_irons",
    scopeLabel: "High-Vis Irons",
    optimalRangeLabel: "MID-LONG",
    muzzleColor: "#F59E0B",
    cost: 800,
    adsZoomOffset: 0.09,
  },
  usps: {
    id: "usps",
    name: "USP-S",
    category: "sidearm",
    fireMode: "semi",
    rpm: 340,
    magSize: 12,
    reserveMax: 48,
    reloadMs: 1300,
    bodyDamage: 32,
    headshotDamage: 98,
    recoilKickY: 5.5,
    recoilSpreadX: 2.2,
    recoilRecoveryPerSec: 52,
    adsRecoilMultiplier: 0.52,
    rangeMultipliers: { close: 1.0, mid: 0.92, long: 0.74 },
    hitConeRadius: 5,
    bulletSpeedMps: 310,
    moveBloomMultiplier: 12,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "tritium_irons",
    scopeLabel: "Tritium Irons",
    optimalRangeLabel: "SHORT-MID",
    muzzleColor: "#2DD4BF",
    cost: 500,
    adsZoomOffset: 0.08,
  },
  p90: {
    id: "p90",
    name: "P90",
    category: "smg",
    fireMode: "auto",
    rpm: 860,
    magSize: 50,
    reserveMax: 150,
    reloadMs: 1850,
    bodyDamage: 19,
    headshotDamage: 42,
    recoilKickY: 9.2,
    recoilSpreadX: 7.4,
    recoilRecoveryPerSec: 42,
    adsRecoilMultiplier: 0.62,
    rangeMultipliers: { close: 1.0, mid: 0.76, long: 0.52 },
    hitConeRadius: 10,
    bulletSpeedMps: 500,
    moveBloomMultiplier: 7.5,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "open_reflex",
    scopeLabel: "Open Reflex",
    optimalRangeLabel: "SHORT",
    muzzleColor: "#2DD4BF",
    cost: 1600,
    adsZoomOffset: 0.13,
  },
  mp5sd: {
    id: "mp5sd",
    name: "MP5-SD",
    category: "smg",
    fireMode: "auto",
    rpm: 620,
    magSize: 30,
    reserveMax: 120,
    reloadMs: 1550,
    bodyDamage: 24,
    headshotDamage: 64,
    recoilKickY: 6.2,
    recoilSpreadX: 3.8,
    recoilRecoveryPerSec: 45,
    adsRecoilMultiplier: 0.55,
    rangeMultipliers: { close: 1.0, mid: 0.92, long: 0.68 },
    hitConeRadius: 8,
    bulletSpeedMps: 420,
    moveBloomMultiplier: 9,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "square_holo",
    scopeLabel: "Square Holo",
    optimalRangeLabel: "SHORT-MID",
    muzzleColor: "#2DD4BF",
    cost: 1400,
    adsZoomOffset: 0.13,
  },
  spas12: {
    id: "spas12",
    name: "SPAS-12",
    category: "shotgun",
    fireMode: "semi",
    rpm: 75,
    magSize: 8,
    reserveMax: 32,
    reloadMs: 2100,
    bodyDamage: 135,
    headshotDamage: 190,
    recoilKickY: 36,
    recoilSpreadX: 11,
    recoilRecoveryPerSec: 48,
    adsRecoilMultiplier: 0.72,
    rangeMultipliers: { close: 1.0, mid: 0.42, long: 0.15 },
    hitConeRadius: 56,
    bulletSpeedMps: 380,
    moveBloomMultiplier: 6,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "ghost_ring",
    scopeLabel: "Ghost Ring",
    optimalRangeLabel: "SHORT",
    muzzleColor: "#FF4655",
    cost: 1850,
    adsZoomOffset: 0.11,
  },
  aa12: {
    id: "aa12",
    name: "AA-12",
    category: "shotgun",
    fireMode: "auto",
    rpm: 210,
    magSize: 20,
    reserveMax: 60,
    reloadMs: 2250,
    bodyDamage: 75,
    headshotDamage: 115,
    recoilKickY: 22,
    recoilSpreadX: 10,
    recoilRecoveryPerSec: 44,
    adsRecoilMultiplier: 0.68,
    rangeMultipliers: { close: 1.0, mid: 0.54, long: 0.2 },
    hitConeRadius: 40,
    bulletSpeedMps: 360,
    moveBloomMultiplier: 7,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "wide_reflex",
    scopeLabel: "Wide Reflex",
    optimalRangeLabel: "SHORT",
    muzzleColor: "#F59E0B",
    cost: 2400,
    adsZoomOffset: 0.12,
  },
  famas: {
    id: "famas",
    name: "FAMAS",
    category: "rifle",
    fireMode: "burst",
    rpm: 460,
    magSize: 24,
    reserveMax: 96,
    reloadMs: 1700,
    bodyDamage: 32,
    headshotDamage: 88,
    recoilKickY: 7.4,
    recoilSpreadX: 3.4,
    recoilRecoveryPerSec: 46,
    adsRecoilMultiplier: 0.54,
    rangeMultipliers: { close: 0.94, mid: 1.0, long: 0.95 },
    hitConeRadius: 5,
    bulletSpeedMps: 800,
    moveBloomMultiplier: 18,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "acog_2x",
    scopeLabel: "2x ACOG",
    optimalRangeLabel: "MID-LONG",
    muzzleColor: "#2DD4BF",
    cost: 2050,
    adsZoomOffset: 0.15,
    burstCount: 3,
  },
  m4a1s: {
    id: "m4a1s",
    name: "M4A1-S",
    category: "rifle",
    fireMode: "auto",
    rpm: 600,
    magSize: 30,
    reserveMax: 120,
    reloadMs: 1600,
    bodyDamage: 35,
    headshotDamage: 132,
    recoilKickY: 8.6,
    recoilSpreadX: 4.5,
    recoilRecoveryPerSec: 44,
    adsRecoilMultiplier: 0.58,
    rangeMultipliers: { close: 1.0, mid: 1.0, long: 0.88 },
    hitConeRadius: 6,
    bulletSpeedMps: 820,
    moveBloomMultiplier: 20,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "red_dot_holo",
    scopeLabel: "Red-Dot Holo",
    optimalRangeLabel: "SHORT-MID",
    muzzleColor: "#2DD4BF",
    cost: 2900,
    adsZoomOffset: 0.14,
  },
  ak47: {
    id: "ak47",
    name: "AK-47",
    category: "rifle",
    fireMode: "auto",
    rpm: 480,
    magSize: 30,
    reserveMax: 120,
    reloadMs: 1750,
    bodyDamage: 42,
    headshotDamage: 162,
    recoilKickY: 14.5,
    recoilSpreadX: 7.8,
    recoilRecoveryPerSec: 40,
    adsRecoilMultiplier: 0.62,
    rangeMultipliers: { close: 0.96, mid: 1.0, long: 1.0 },
    hitConeRadius: 5,
    bulletSpeedMps: 715,
    moveBloomMultiplier: 30,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "raised_red_dot",
    scopeLabel: "Raised Red-Dot",
    optimalRangeLabel: "MID-LONG",
    muzzleColor: "#F59E0B",
    cost: 2900,
    adsZoomOffset: 0.14,
  },
  kar98k: {
    id: "kar98k",
    name: "Kar98k",
    category: "sniper",
    fireMode: "semi",
    rpm: 68,
    magSize: 5,
    reserveMax: 25,
    reloadMs: 2150,
    bodyDamage: 95,
    headshotDamage: 215,
    recoilKickY: 20,
    recoilSpreadX: 3,
    recoilRecoveryPerSec: 46,
    adsRecoilMultiplier: 0.55,
    rangeMultipliers: { close: 0.88, mid: 1.0, long: 1.05 },
    hitConeRadius: 4,
    bulletSpeedMps: 840,
    moveBloomMultiplier: 44,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "scope_2_5x",
    scopeLabel: "2.5x Marksman",
    optimalRangeLabel: "LONG",
    muzzleColor: "#F59E0B",
    cost: 3400,
    adsZoomOffset: 0.17,
  },
  awm: {
    id: "awm",
    name: "AWM",
    category: "sniper",
    fireMode: "semi",
    rpm: 36,
    magSize: 5,
    reserveMax: 20,
    reloadMs: 2450,
    bodyDamage: 160,
    headshotDamage: 260,
    recoilKickY: 42,
    recoilSpreadX: 4,
    recoilRecoveryPerSec: 40,
    adsRecoilMultiplier: 0.5,
    rangeMultipliers: { close: 0.95, mid: 1.0, long: 1.08 },
    hitConeRadius: 3,
    bulletSpeedMps: 900,
    moveBloomMultiplier: 52,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "scope_4x",
    scopeLabel: "4x Ballistic",
    optimalRangeLabel: "LONG",
    muzzleColor: "#FF4655",
    cost: 4700,
    adsZoomOffset: 0.18,
  },
  m249: {
    id: "m249",
    name: "M249",
    category: "heavy",
    fireMode: "auto",
    rpm: 720,
    magSize: 100,
    reserveMax: 200,
    reloadMs: 2700,
    bodyDamage: 30,
    headshotDamage: 74,
    recoilKickY: 11.2,
    recoilSpreadX: 8.6,
    recoilRecoveryPerSec: 36,
    adsRecoilMultiplier: 0.64,
    rangeMultipliers: { close: 0.95, mid: 1.0, long: 0.84 },
    hitConeRadius: 9,
    bulletSpeedMps: 780,
    moveBloomMultiplier: 26,
    limbMultiplier: DEFAULT_LIMB_MULTIPLIER,
    scopeType: "wide_holo",
    scopeLabel: "Wide Holo",
    optimalRangeLabel: "MID",
    muzzleColor: "#F59E0B",
    cost: 3200,
    adsZoomOffset: 0.14,
  },
};

export const SHIELDS: Record<ShieldId, ShieldSpec> = {
  lightShield: {
    id: "lightShield",
    name: "Light Shield",
    shieldHp: 50,
    absorptionRate: 0.66,
    cost: 400,
    description: "Absorbs 66% of incoming damage up to 50 Shield HP.",
  },
  heavyShield: {
    id: "heavyShield",
    name: "Heavy Shield",
    shieldHp: 100,
    absorptionRate: 0.66,
    cost: 1000,
    description: "Absorbs 66% of incoming damage up to 100 Shield HP.",
  },
};

export const WEAPON_LIST: readonly WeaponSpec[] = Object.values(WEAPONS);
export const SHIELD_LIST: readonly ShieldSpec[] = Object.values(SHIELDS);

export const DEFAULT_PRIMARY_WEAPON_ID: WeaponId = "m4a1s";
export const DEFAULT_SIDEARM_WEAPON_ID: WeaponId = "glock18";
export const DEFAULT_WEAPON_ID: WeaponId = DEFAULT_PRIMARY_WEAPON_ID;

export function getFireIntervalMs(weapon: WeaponSpec): number {
  return 60000 / weapon.rpm;
}

export function evaluateZoneDamage(
  weapon: WeaponSpec,
  zone: HitZone,
  rangeBand: RangeBand = "mid"
): number {
  let baseDamage = weapon.bodyDamage;
  if (zone === "HEADSHOT") {
    baseDamage = weapon.headshotDamage;
  } else if (zone === "LIMB") {
    baseDamage = weapon.bodyDamage * weapon.limbMultiplier;
  } else if (zone === "GRAZE") {
    baseDamage = weapon.bodyDamage * GRAZE_DAMAGE_MULTIPLIER;
  }
  const multiplier = weapon.rangeMultipliers[rangeBand];
  return Math.max(1, Math.round(baseDamage * multiplier));
}

export function isFullScreenScope(scopeType: ScopeType): boolean {
  return scopeType === "scope_2_5x" || scopeType === "scope_4x";
}
