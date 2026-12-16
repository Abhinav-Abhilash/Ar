export type WeaponId = "tactical-rifle";

export type HitZone = "HEADSHOT" | "BODY";

export interface WeaponSpec {
  readonly id: WeaponId;
  readonly name: string;
  readonly magSize: number;
  readonly reserveMax: number;
  readonly rpm: number;
  readonly bodyDamage: number;
  readonly headshotMultiplier: number;
  readonly reloadMs: number;
  /** Forward/center camera pull-in offset used by the 3D WeaponRig during ADS. */
  readonly adsZoomOffset: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  "tactical-rifle": {
    id: "tactical-rifle",
    name: "MK-IV LASER CARBINE",
    magSize: 30,
    reserveMax: 120,
    rpm: 600,
    bodyDamage: 24,
    headshotMultiplier: 2.0,
    reloadMs: 1600,
    adsZoomOffset: 0.14,
  },
};

export const DEFAULT_WEAPON_ID: WeaponId = "tactical-rifle";

export function getFireIntervalMs(weapon: WeaponSpec): number {
  return 60000 / weapon.rpm;
}

export function evaluateZoneDamage(weapon: WeaponSpec, zone: HitZone): number {
  return zone === "HEADSHOT"
    ? Math.round(weapon.bodyDamage * weapon.headshotMultiplier)
    : weapon.bodyDamage;
}
