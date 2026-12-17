import {
  DronePerkId,
  EYE_CRIT_BASE_MULTIPLIER,
  EYE_CRIT_OVERCHARGE_MULTIPLIER,
} from "./droneWaves";
import {
  DEFAULT_PRIMARY_WEAPON_ID,
  DEFAULT_SIDEARM_WEAPON_ID,
  evaluateZoneDamage,
  getFireIntervalMs,
  HitZone,
  RangeBand,
  ShieldId,
  SHIELDS,
  WEAPONS,
  WeaponId,
  WeaponSpec,
} from "./weapons";

export const DEFAULT_MAX_HP = 250;
export const SHIELD_DAMAGE_ABSORPTION = 0.66;
export const MAX_RECOIL_Y = 96;
export const MAX_RECOIL_X = 54;
export const MOVEMENT_DEADZONE_MPS = 0.12;
export const MAX_MOVEMENT_BLOOM_PX = 120;
export const ADS_MOVE_BLOOM_SCALE = 0.6;

export type LoadoutSlot = "primary" | "sidearm";

export interface SlotAmmoState {
  readonly weaponId: WeaponId;
  readonly magAmmo: number;
  readonly reserveAmmo: number;
}

export interface RecoilState {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly bloom: number;
}

export interface CombatTelemetry {
  readonly shotsFired: number;
  readonly shotsHit: number;
  readonly headshots: number;
  readonly totalDamage: number;
}

export interface CombatState {
  readonly weapon: WeaponSpec;
  readonly activeSlot: LoadoutSlot;
  readonly primary: SlotAmmoState;
  readonly sidearm: SlotAmmoState;
  readonly shieldId: ShieldId | null;
  readonly shieldHp: number;
  readonly maxShieldHp: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly magAmmo: number;
  readonly reserveAmmo: number;
  readonly isAiming: boolean;
  readonly isReloading: boolean;
  readonly reloadStartedAtMs: number | null;
  readonly reloadEndsAtMs: number | null;
  readonly lastFiredAtMs: number | null;
  readonly rpmMultiplier: number;
  readonly eyeCritMultiplier: number;
  readonly shooterSpeedMps: number;
  readonly movementBloom: number;
  readonly recoil: RecoilState;
  readonly telemetry: CombatTelemetry;
}

export type FireAttemptResult =
  | {
      readonly fired: true;
      readonly spreadOffset: { readonly x: number; readonly y: number };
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

function createSlotState(weaponId: WeaponId): SlotAmmoState {
  const spec = WEAPONS[weaponId];
  return {
    weaponId,
    magAmmo: spec.magSize,
    reserveAmmo: spec.reserveMax,
  };
}

export function createCombatState(
  primaryWeaponId: WeaponId = DEFAULT_PRIMARY_WEAPON_ID,
  maxHp: number = DEFAULT_MAX_HP,
  sidearmWeaponId: WeaponId = DEFAULT_SIDEARM_WEAPON_ID,
  shieldId: ShieldId | null = null
): CombatState {
  const primary = createSlotState(primaryWeaponId);
  const sidearm = createSlotState(sidearmWeaponId);
  const activeWeapon = WEAPONS[primary.weaponId];
  const shieldHp = shieldId ? SHIELDS[shieldId].shieldHp : 0;

  return {
    weapon: activeWeapon,
    activeSlot: "primary",
    primary,
    sidearm,
    shieldId,
    shieldHp,
    maxShieldHp: shieldHp,
    hp: maxHp,
    maxHp,
    magAmmo: primary.magAmmo,
    reserveAmmo: primary.reserveAmmo,
    isAiming: false,
    isReloading: false,
    reloadStartedAtMs: null,
    reloadEndsAtMs: null,
    lastFiredAtMs: null,
    rpmMultiplier: 1,
    eyeCritMultiplier: EYE_CRIT_BASE_MULTIPLIER,
    shooterSpeedMps: 0,
    movementBloom: 0,
    recoil: { offsetX: 0, offsetY: 0, bloom: 0 },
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
  const lowMagThreshold = Math.max(1, Math.ceil(state.weapon.magSize * 0.3));
  const canHoldMoreReserve = state.reserveAmmo < state.weapon.reserveMax;
  if (!canHoldMoreReserve) {
    return false;
  }
  return state.magAmmo <= lowMagThreshold || state.reserveAmmo === 0;
}

export function computeMovementBloom(
  shooterSpeedMps: number,
  weapon: WeaponSpec,
  isAiming: boolean
): number {
  const effectiveSpeed = Math.max(0, shooterSpeedMps - MOVEMENT_DEADZONE_MPS);
  if (effectiveSpeed <= 0) {
    return 0;
  }
  const adsScale = isAiming ? ADS_MOVE_BLOOM_SCALE : 1;
  return Math.min(
    MAX_MOVEMENT_BLOOM_PX,
    effectiveSpeed * weapon.moveBloomMultiplier * adsScale
  );
}

export function sampleShotSpreadOffset(
  movementBloomPx: number,
  shotCounter: number
): { readonly x: number; readonly y: number } {
  if (movementBloomPx <= 0.5) {
    return { x: 0, y: 0 };
  }
  const hashA = ((shotCounter * 0.61803398875 + 0.13) % 1 + 1) % 1;
  const hashB = ((shotCounter * 0.75487766625 + 0.37) % 1 + 1) % 1;
  const radius = Math.sqrt(0.2 + 0.8 * hashA) * movementBloomPx;
  const angle = hashB * Math.PI * 2;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

export function updateShooterSpeed(
  state: CombatState,
  shooterSpeedMps: number
): CombatState {
  const clampedSpeed = Math.max(0, Math.min(8, shooterSpeedMps));
  const nextBloom = computeMovementBloom(
    clampedSpeed,
    state.weapon,
    state.isAiming
  );
  if (
    Math.abs(clampedSpeed - state.shooterSpeedMps) < 0.02 &&
    Math.abs(nextBloom - state.movementBloom) < 0.3
  ) {
    return state;
  }
  return {
    ...state,
    shooterSpeedMps: clampedSpeed,
    movementBloom: nextBloom,
  };
}

export function setAiming(state: CombatState, aiming: boolean): CombatState {
  if (state.isAiming === aiming) {
    return state;
  }
  return {
    ...state,
    isAiming: aiming,
    movementBloom: computeMovementBloom(
      state.shooterSpeedMps,
      state.weapon,
      aiming
    ),
  };
}

export function toggleAiming(state: CombatState): CombatState {
  return setAiming(state, !state.isAiming);
}

export function equipWeapon(
  state: CombatState,
  weaponId: WeaponId
): CombatState {
  const spec = WEAPONS[weaponId];
  const targetSlot: LoadoutSlot =
    spec.category === "sidearm" ? "sidearm" : "primary";

  const nextPrimary =
    targetSlot === "primary" ? createSlotState(weaponId) : state.primary;
  const nextSidearm =
    targetSlot === "sidearm" ? createSlotState(weaponId) : state.sidearm;
  const activeSlotState = targetSlot === "primary" ? nextPrimary : nextSidearm;

  return {
    ...state,
    weapon: spec,
    activeSlot: targetSlot,
    primary: nextPrimary,
    sidearm: nextSidearm,
    magAmmo: activeSlotState.magAmmo,
    reserveAmmo: activeSlotState.reserveAmmo,
    isAiming: false,
    isReloading: false,
    reloadStartedAtMs: null,
    reloadEndsAtMs: null,
    lastFiredAtMs: null,
    rpmMultiplier: 1,
    eyeCritMultiplier: EYE_CRIT_BASE_MULTIPLIER,
    movementBloom: computeMovementBloom(state.shooterSpeedMps, spec, false),
    recoil: { offsetX: 0, offsetY: 0, bloom: 0 },
  };
}

export function switchLoadoutSlot(
  state: CombatState,
  slot: LoadoutSlot
): CombatState {
  if (state.activeSlot === slot) {
    return state;
  }

  const slotData = slot === "primary" ? state.primary : state.sidearm;
  const nextWeapon = WEAPONS[slotData.weaponId];

  return {
    ...state,
    weapon: nextWeapon,
    activeSlot: slot,
    magAmmo: slotData.magAmmo,
    reserveAmmo: slotData.reserveAmmo,
    isAiming: false,
    isReloading: false,
    reloadStartedAtMs: null,
    reloadEndsAtMs: null,
    movementBloom: computeMovementBloom(
      state.shooterSpeedMps,
      nextWeapon,
      false
    ),
    recoil: { offsetX: 0, offsetY: 0, bloom: 0 },
  };
}

export function toggleLoadoutSlot(state: CombatState): CombatState {
  return switchLoadoutSlot(
    state,
    state.activeSlot === "primary" ? "sidearm" : "primary"
  );
}

export function equipShield(
  state: CombatState,
  shieldId: ShieldId | null
): CombatState {
  if (!shieldId) {
    return {
      ...state,
      shieldId: null,
      shieldHp: 0,
      maxShieldHp: 0,
    };
  }
  const spec = SHIELDS[shieldId];
  return {
    ...state,
    shieldId,
    shieldHp: spec.shieldHp,
    maxShieldHp: spec.shieldHp,
  };
}

export function kickRecoil(
  recoil: RecoilState,
  weapon: WeaponSpec,
  isAiming: boolean,
  shotCounter: number
): RecoilState {
  const adsScale = isAiming ? weapon.adsRecoilMultiplier : 1;
  const horizontalSign = shotCounter % 2 === 0 ? 1 : -1;
  const horizontalJitter =
    (((shotCounter * 37) % 100) / 100) * 0.7 + 0.3;

  const nextY = Math.min(
    MAX_RECOIL_Y,
    recoil.offsetY + weapon.recoilKickY * adsScale
  );
  const nextX = Math.max(
    -MAX_RECOIL_X,
    Math.min(
      MAX_RECOIL_X,
      recoil.offsetX +
        horizontalSign * weapon.recoilSpreadX * horizontalJitter * adsScale
    )
  );
  const nextBloom = Math.min(1, recoil.bloom + 0.24 * adsScale);

  return {
    offsetX: nextX,
    offsetY: nextY,
    bloom: nextBloom,
  };
}

export function recoverRecoil(
  recoil: RecoilState,
  weapon: WeaponSpec,
  dtSec: number
): RecoilState {
  if (
    recoil.offsetX === 0 &&
    recoil.offsetY === 0 &&
    recoil.bloom === 0
  ) {
    return recoil;
  }

  const recovery = weapon.recoilRecoveryPerSec * dtSec;
  const nextY = Math.max(0, recoil.offsetY - recovery);

  let nextX = recoil.offsetX;
  const horizontalRecovery = recovery * 0.75;
  if (Math.abs(nextX) <= horizontalRecovery) {
    nextX = 0;
  } else {
    nextX -= Math.sign(nextX) * horizontalRecovery;
  }

  const nextBloom = Math.max(0, recoil.bloom - dtSec * 2.8);

  return {
    offsetX: nextX,
    offsetY: nextY,
    bloom: nextBloom,
  };
}

function withActiveSlotAmmo(
  state: CombatState,
  magAmmo: number,
  reserveAmmo: number
): CombatState {
  const updatedSlot: SlotAmmoState = {
    weaponId: state.weapon.id,
    magAmmo,
    reserveAmmo,
  };

  return {
    ...state,
    magAmmo,
    reserveAmmo,
    primary: state.activeSlot === "primary" ? updatedSlot : state.primary,
    sidearm: state.activeSlot === "sidearm" ? updatedSlot : state.sidearm,
  };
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

export function tickCombatState(
  state: CombatState,
  nowMs: number
): ReloadTickResult {
  if (!state.isReloading || state.reloadEndsAtMs === null) {
    return { completed: false, state };
  }

  if (nowMs < state.reloadEndsAtMs) {
    return { completed: false, state };
  }

  const needed = Math.max(0, state.weapon.magSize - state.magAmmo);
  const transferred = Math.min(needed, state.reserveAmmo);

  const ammoUpdated = withActiveSlotAmmo(
    state,
    state.magAmmo + transferred,
    state.reserveAmmo - transferred
  );

  return {
    completed: true,
    state: {
      ...ammoUpdated,
      isReloading: false,
      reloadStartedAtMs: null,
      reloadEndsAtMs: null,
    },
  };
}

export function tryFireWeapon(
  state: CombatState,
  nowMs: number,
  options?: { readonly ignoreCooldown?: boolean }
): FireAttemptResult {
  if (state.hp <= 0) {
    return { fired: false, reason: "downed", state };
  }

  if (state.isReloading) {
    return { fired: false, reason: "reloading", state };
  }

  if (state.magAmmo <= 0) {
    return { fired: false, reason: "empty", state };
  }

  if (!options?.ignoreCooldown) {
    const intervalMs =
      getFireIntervalMs(state.weapon) / Math.max(1, state.rpmMultiplier);
    if (state.lastFiredAtMs !== null && nowMs - state.lastFiredAtMs < intervalMs) {
      return { fired: false, reason: "cooldown", state };
    }
  }

  const nextShotsFired = state.telemetry.shotsFired + 1;
  const spreadOffset = sampleShotSpreadOffset(
    state.movementBloom,
    nextShotsFired
  );
  const ammoUpdated = withActiveSlotAmmo(
    state,
    state.magAmmo - 1,
    state.reserveAmmo
  );

  return {
    fired: true,
    spreadOffset,
    state: {
      ...ammoUpdated,
      lastFiredAtMs: nowMs,
      recoil: kickRecoil(
        state.recoil,
        state.weapon,
        state.isAiming,
        nextShotsFired
      ),
      telemetry: {
        ...state.telemetry,
        shotsFired: nextShotsFired,
      },
    },
  };
}

export function recordHitConfirmed(
  state: CombatState,
  zone: HitZone,
  damageOverride?: number,
  rangeBand: RangeBand = "mid"
): CombatState {
  const damage =
    damageOverride ?? evaluateZoneDamage(state.weapon, zone, rangeBand);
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
  const nextState = withActiveSlotAmmo(
    state,
    state.magAmmo,
    state.reserveAmmo + addedRounds
  );

  return {
    granted: true,
    addedRounds,
    state: nextState,
  };
}

export function applyIncomingDamage(
  state: CombatState,
  amount: number
): CombatState {
  if (amount <= 0 || state.hp <= 0) {
    return state;
  }

  let shieldAbsorbed = 0;
  if (state.shieldHp > 0) {
    const desiredAbsorption = Math.round(amount * SHIELD_DAMAGE_ABSORPTION);
    shieldAbsorbed = Math.min(state.shieldHp, desiredAbsorption);
  }

  const hpDamage = Math.max(0, amount - shieldAbsorbed);

  return {
    ...state,
    shieldHp: Math.max(0, state.shieldHp - shieldAbsorbed),
    hp: Math.max(0, state.hp - hpDamage),
  };
}

export function syncAuthoritativeHp(
  state: CombatState,
  hp: number,
  maxHp?: number,
  shieldHp?: number,
  maxShieldHp?: number
): CombatState {
  const nextMaxHp = maxHp ?? state.maxHp;
  const clampedHp = Math.max(0, Math.min(nextMaxHp, hp));
  const nextMaxShield = maxShieldHp ?? state.maxShieldHp;
  const clampedShield =
    shieldHp !== undefined
      ? Math.max(0, Math.min(Math.max(nextMaxShield, shieldHp), shieldHp))
      : state.shieldHp;

  if (
    state.hp === clampedHp &&
    state.maxHp === nextMaxHp &&
    state.shieldHp === clampedShield &&
    state.maxShieldHp === nextMaxShield
  ) {
    return state;
  }
  return {
    ...state,
    hp: clampedHp,
    maxHp: nextMaxHp,
    shieldHp: clampedShield,
    maxShieldHp: nextMaxShield,
  };
}

export function applyDronePerk(
  state: CombatState,
  perkId: DronePerkId
): CombatState {
  switch (perkId) {
    case "optic_overcharge":
      return {
        ...state,
        eyeCritMultiplier: EYE_CRIT_OVERCHARGE_MULTIPLIER,
      };
    case "rapid_chamber":
      return {
        ...state,
        rpmMultiplier: Number((state.rpmMultiplier * 1.2).toFixed(3)),
      };
    case "aegis_pulse":
      return {
        ...state,
        shieldId: "heavyShield",
        shieldHp: Math.max(state.shieldHp, 100),
        maxShieldHp: Math.max(state.maxShieldHp, 100),
      };
  }
}
