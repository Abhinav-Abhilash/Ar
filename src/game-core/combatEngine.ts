import {
  DEFAULT_WEAPON_ID,
  evaluateZoneDamage,
  getFireIntervalMs,
  HitZone,
  WEAPONS,
  WeaponId,
  WeaponSpec,
} from "./weapons";

export const DEFAULT_MAX_HP = 250;

export interface CombatTelemetry {
  readonly shotsFired: number;
  readonly shotsHit: number;
  readonly headshots: number;
  readonly totalDamage: number;
}

export interface CombatState {
  readonly weapon: WeaponSpec;
  readonly hp: number;
  readonly maxHp: number;
  readonly magAmmo: number;
  readonly reserveAmmo: number;
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly reloadStartedAtMs: number | null;
  readonly reloadEndsAtMs: number | null;
  readonly lastFiredAtMs: number | null;
  readonly telemetry: CombatTelemetry;
}

export type FireAttemptResult =
  | {
      readonly fired: true;
      readonly state: CombatState;
    }
  | {
      readonly fired: false;
      readonly reason: "reloading" | "cooldown" | "empty" | "downed";
      readonly state: CombatState;
    };

export interface ReloadTickResult {
  readonly completed: boolean;
  readonly state: CombatState;
}

export interface MagazineGrantResult {
  readonly granted: boolean;
  readonly addedRounds: number;
  readonly state: CombatState;
}

export function createCombatState(
  weaponId: WeaponId = DEFAULT_WEAPON_ID,
  maxHp: number = DEFAULT_MAX_HP
): CombatState {
  const weapon = WEAPONS[weaponId];
  return {
    weapon,
    hp: maxHp,
    maxHp,
    magAmmo: weapon.magSize,
    reserveAmmo: weapon.reserveMax,
    isAiming: false,
    isReloading: false,
    reloadStartedAtMs: null,
    reloadEndsAtMs: null,
    lastFiredAtMs: null,
    telemetry: {
      shotsFired: 0,
      shotsHit: 0,
      headshots: 0,
      totalDamage: 0,
    },
  };
}

export function getAccuracyRatio(state: CombatState): number {
  if (state.telemetry.shotsFired === 0) {
    return 0;
  }
  return state.telemetry.shotsHit / state.telemetry.shotsFired;
}

export function getReloadProgress(state: CombatState, nowMs: number): number {
  if (
    !state.isReloading ||
    state.reloadStartedAtMs === null ||
    state.reloadEndsAtMs === null
  ) {
    return 0;
  }
  const duration = state.reloadEndsAtMs - state.reloadStartedAtMs;
  if (duration <= 0) {
    return 1;
  }
  const elapsed = nowMs - state.reloadStartedAtMs;
  return Math.max(0, Math.min(1, elapsed / duration));
}

export function isAmmoLowOrEmpty(state: CombatState): boolean {
  const lowMagThreshold = Math.ceil(state.weapon.magSize * 0.3);
  const canHoldMoreReserve = state.reserveAmmo < state.weapon.reserveMax;
  if (!canHoldMoreReserve) {
    return false;
  }
  return state.magAmmo <= lowMagThreshold || state.reserveAmmo === 0;
}

export function setAiming(state: CombatState, aiming: boolean): CombatState {
  if (state.isAiming === aiming) {
    return state;
  }
  return {
    ...state,
    isAiming: aiming,
  };
}

export function toggleAiming(state: CombatState): CombatState {
  return setAiming(state, !state.isAiming);
}

export function startReload(state: CombatState, nowMs: number): CombatState {
  if (
    state.hp <= 0 ||
    state.isReloading ||
    state.magAmmo >= state.weapon.magSize ||
    state.reserveAmmo <= 0
  ) {
    return state;
  }

  return {
    ...state,
    isReloading: true,
    reloadStartedAtMs: nowMs,
    reloadEndsAtMs: nowMs + state.weapon.reloadMs,
  };
}

export function tickCombatState(state: CombatState, nowMs: number): ReloadTickResult {
  if (!state.isReloading || state.reloadEndsAtMs === null) {
    return { completed: false, state };
  }

  if (nowMs < state.reloadEndsAtMs) {
    return { completed: false, state };
  }

  const needed = Math.max(0, state.weapon.magSize - state.magAmmo);
  const transferred = Math.min(needed, state.reserveAmmo);

  return {
    completed: true,
    state: {
      ...state,
      magAmmo: state.magAmmo + transferred,
      reserveAmmo: state.reserveAmmo - transferred,
      isReloading: false,
      reloadStartedAtMs: null,
      reloadEndsAtMs: null,
    },
  };
}

export function tryFireWeapon(state: CombatState, nowMs: number): FireAttemptResult {
  if (state.hp <= 0) {
    return { fired: false, reason: "downed", state };
  }

  if (state.isReloading) {
    return { fired: false, reason: "reloading", state };
  }

  if (state.magAmmo <= 0) {
    return { fired: false, reason: "empty", state };
  }

  const intervalMs = getFireIntervalMs(state.weapon);
  if (state.lastFiredAtMs !== null && nowMs - state.lastFiredAtMs < intervalMs) {
    return { fired: false, reason: "cooldown", state };
  }

  return {
    fired: true,
    state: {
      ...state,
      magAmmo: state.magAmmo - 1,
      lastFiredAtMs: nowMs,
      telemetry: {
        ...state.telemetry,
        shotsFired: state.telemetry.shotsFired + 1,
      },
    },
  };
}

export function recordHitConfirmed(
  state: CombatState,
  zone: HitZone,
  damageOverride?: number
): CombatState {
  const damage = damageOverride ?? evaluateZoneDamage(state.weapon, zone);
  return {
    ...state,
    telemetry: {
      ...state.telemetry,
      shotsHit: state.telemetry.shotsHit + 1,
      headshots: state.telemetry.headshots + (zone === "HEADSHOT" ? 1 : 0),
      totalDamage: state.telemetry.totalDamage + damage,
    },
  };
}

export function grantMagazine(state: CombatState): MagazineGrantResult {
  const room = Math.max(0, state.weapon.reserveMax - state.reserveAmmo);
  if (room <= 0) {
    return { granted: false, addedRounds: 0, state };
  }

  const addedRounds = Math.min(state.weapon.magSize, room);
  return {
    granted: true,
    addedRounds,
    state: {
      ...state,
      reserveAmmo: state.reserveAmmo + addedRounds,
    },
  };
}

export function applyIncomingDamage(state: CombatState, amount: number): CombatState {
  if (amount <= 0 || state.hp <= 0) {
    return state;
  }
  return {
    ...state,
    hp: Math.max(0, state.hp - amount),
  };
}

export function syncAuthoritativeHp(
  state: CombatState,
  hp: number,
  maxHp?: number
): CombatState {
  const nextMaxHp = maxHp ?? state.maxHp;
  const clampedHp = Math.max(0, Math.min(nextMaxHp, hp));
  if (state.hp === clampedHp && state.maxHp === nextMaxHp) {
    return state;
  }
  return {
    ...state,
    hp: clampedHp,
    maxHp: nextMaxHp,
  };
}
