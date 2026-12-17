export type DroneArchetype = "scout" | "heavy_shield" | "boss_warden";

export type DronePerkId = "optic_overcharge" | "rapid_chamber" | "aegis_pulse";

export interface DroneArchetypeSpec {
  readonly archetype: DroneArchetype;
  readonly label: string;
  readonly maxHp: number;
  readonly bodyRadius: number;
  readonly eyeRadius: number;
  readonly eyeForwardOffset: number;
  readonly orbitSpeedRad: number;
  readonly minRadius: number;
  readonly maxRadius: number;
  readonly attackIntervalMs: number;
  readonly telegraphDurationMs: number;
  readonly attackDamage: number;
  readonly magDropChance: number;
}

export interface DronePerkSpec {
  readonly id: DronePerkId;
  readonly title: string;
  readonly subtitle: string;
  readonly accentColor: string;
}

export const EYE_CRIT_BASE_MULTIPLIER = 2.5;
export const EYE_CRIT_OVERCHARGE_MULTIPLIER = 3.0;

export const DRONE_SPECS: Record<DroneArchetype, DroneArchetypeSpec> = {
  scout: {
    archetype: "scout",
    label: "SCOUT",
    maxHp: 90,
    bodyRadius: 0.24,
    eyeRadius: 0.085,
    eyeForwardOffset: 0.16,
    orbitSpeedRad: 0.65,
    minRadius: 1.8,
    maxRadius: 2.6,
    attackIntervalMs: 5200,
    telegraphDurationMs: 1200,
    attackDamage: 18,
    magDropChance: 0.45,
  },
  heavy_shield: {
    archetype: "heavy_shield",
    label: "HEAVY SHIELD",
    maxHp: 210,
    bodyRadius: 0.34,
    eyeRadius: 0.105,
    eyeForwardOffset: 0.22,
    orbitSpeedRad: 0.42,
    minRadius: 2.1,
    maxRadius: 2.9,
    attackIntervalMs: 6000,
    telegraphDurationMs: 1350,
    attackDamage: 30,
    magDropChance: 0.65,
  },
  boss_warden: {
    archetype: "boss_warden",
    label: "BOSS WARDEN",
    maxHp: 560,
    bodyRadius: 0.48,
    eyeRadius: 0.145,
    eyeForwardOffset: 0.31,
    orbitSpeedRad: 0.34,
    minRadius: 2.5,
    maxRadius: 3.3,
    attackIntervalMs: 4800,
    telegraphDurationMs: 1450,
    attackDamage: 46,
    magDropChance: 1.0,
  },
};

export const DRONE_PERKS: Record<DronePerkId, DronePerkSpec> = {
  optic_overcharge: {
    id: "optic_overcharge",
    title: "OPTIC OVERCHARGE",
    subtitle: "3X EYE DMG",
    accentColor: "#FF4655",
  },
  rapid_chamber: {
    id: "rapid_chamber",
    title: "RAPID CHAMBER",
    subtitle: "+20% RPM",
    accentColor: "#F59E0B",
  },
  aegis_pulse: {
    id: "aegis_pulse",
    title: "AEGIS PULSE",
    subtitle: "+100 SHIELD",
    accentColor: "#2DD4BF",
  },
};

export const DRONE_PERK_LIST: readonly DronePerkSpec[] =
  Object.values(DRONE_PERKS);

export function getWaveArchetypes(wave: number): DroneArchetype[] {
  const isBossWave = wave % 3 === 0;
  if (wave === 1) {
    return ["scout", "scout", "scout"];
  }
  if (wave === 2) {
    return ["scout", "scout", "heavy_shield", "scout"];
  }
  if (isBossWave) {
    const extraScouts = Math.min(3, Math.floor(wave / 3) + 1);
    const list: DroneArchetype[] = ["boss_warden"];
    for (let i = 0; i < extraScouts; i += 1) {
      list.push(i % 2 === 1 && wave >= 6 ? "heavy_shield" : "scout");
    }
    return list;
  }

  const count = Math.min(6, 3 + Math.floor(wave / 2));
  const result: DroneArchetype[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(i % 3 === 1 ? "heavy_shield" : "scout");
  }
  return result;
}

export function pickTwoUpgradePerks(wave: number): [DronePerkSpec, DronePerkSpec] {
  const idxA = wave % DRONE_PERK_LIST.length;
  const idxB = (wave + 1) % DRONE_PERK_LIST.length;
  return [DRONE_PERK_LIST[idxA], DRONE_PERK_LIST[idxB]];
}
