import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer, AudioSource } from "expo-audio";
import type { WeaponId } from "../game-core/weapons";

export type SfxEventKey =
  | "fire_light"
  | "fire_heavy"
  | "fire_sniper"
  | "fire_shotgun"
  | "reload_start"
  | "reload_complete"
  | "slide_lock"
  | "equip";

/**
 * Optional 1-line asset overrides: drop `.wav` / `.mp3` clips under `assets/audio/`
 * and require them here (e.g. `fire_heavy: require("../../assets/audio/ak47.wav")`).
 */
export const SFX_ASSETS: Partial<Record<SfxEventKey, AudioSource>> = {};

let audioInitialized = false;
const playerCache = new Map<SfxEventKey, AudioPlayer>();

function getFireKeyForWeapon(weaponId: WeaponId): SfxEventKey {
  switch (weaponId) {
    case "kar98k":
    case "awm":
      return "fire_sniper";
    case "spas12":
    case "aa12":
      return "fire_shotgun";
    case "desertEagle":
    case "ak47":
    case "m249":
      return "fire_heavy";
    default:
      return "fire_light";
  }
}

function getOrCreatePlayer(key: SfxEventKey): AudioPlayer | null {
  const cached = playerCache.get(key);
  if (cached) {
    return cached;
  }

  const source = SFX_ASSETS[key];
  if (!source) {
    return null;
  }

  try {
    const player = createAudioPlayer(source);
    playerCache.set(key, player);
    return player;
  } catch {
    return null;
  }
}

function playKey(key: SfxEventKey, volume = 0.85): void {
  const player = getOrCreatePlayer(key);
  if (!player) {
    return;
  }

  try {
    player.volume = volume;
    void player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Keep gameplay uninterrupted if an audio device is unavailable.
  }
}

export async function initSoundSession(): Promise<void> {
  if (audioInitialized) {
    return;
  }
  audioInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
    });
  } catch {
    // Ignore audio session config errors on unsupported platforms.
  }
}

export function playFireSound(weaponId: WeaponId): void {
  playKey(getFireKeyForWeapon(weaponId), 0.9);
}

export function playReloadStartSound(_weaponId: WeaponId): void {
  playKey("reload_start", 0.75);
}

export function playReloadCompleteSound(): void {
  playKey("reload_complete", 0.8);
}

export function playSlideLockSound(): void {
  playKey("slide_lock", 0.7);
}

export function playEquipSound(_weaponId: WeaponId): void {
  playKey("equip", 0.65);
}

export function disposeSoundManager(): void {
  for (const player of playerCache.values()) {
    try {
      player.remove();
    } catch {
      // Ignore cleanup errors.
    }
  }
  playerCache.clear();
}
