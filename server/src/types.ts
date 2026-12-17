export type HitZone = "HEADSHOT" | "BODY" | "LIMB" | "GRAZE";

export type RangeBand = "close" | "mid" | "long";

export type UtilityType = "flashbang" | "smoke" | "frag";

export type MatchEndReason = "elimination" | "timeout" | "forfeit";

export interface PlayerHpSnapshot {
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
}

export interface PlayerMatchStats {
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  accuracyPct: number;
  totalDamage: number;
  hpRemaining: number;
}

export type ClientToServerMessage =
  | {
      type: "CREATE_ROOM";
      hp?: number;
      shieldHp?: number;
      durationSec?: number;
      playerName?: string;
    }
  | {
      type: "JOIN_ROOM";
      code: string;
      shieldHp?: number;
      playerName?: string;
    }
  | {
      type: "START_MATCH";
      code?: string;
    }
  | {
      type: "SET_SHIELD";
      shieldHp: number;
    }
  | {
      type: "SHOT_FIRED";
    }
  | {
      type: "HIT_CLAIM";
      weaponId?: string;
      damage: number;
      zone: HitZone;
      rangeBand?: RangeBand;
      timestamp: number;
    }
  | {
      type: "USE_UTILITY";
      utilityType: UtilityType;
      timestamp?: number;
    }
  | {
      type: "REMATCH";
    }
  | {
      type: "REMATCH_REQUEST";
    }
  | {
      type: "LEAVE_ROOM";
    }
  | {
      type: "PING";
      timestamp: number;
    };

export type ServerToClientMessage =
  | {
      type: "ROOM_CREATED";
      code: string;
      playerId: string;
      maxHp: number;
      durationSec: number;
    }
  | {
      type: "ROOM_JOINED";
      code: string;
      playerId: string;
      isHost: boolean;
      playersCount: number;
      maxHp: number;
      durationSec: number;
    }
  | {
      type: "PLAYER_JOINED";
      code: string;
      playersCount: number;
    }
  | {
      type: "PLAYER_LEFT";
      code: string;
      playersCount: number;
    }
  | {
      type: "MATCH_START";
      code: string;
      durationSec: number;
      maxHp: number;
      startedAtMs: number;
      players: Record<string, PlayerHpSnapshot>;
    }
  | {
      type: "DAMAGE_TAKEN";
      weaponId?: string;
      damage: number;
      hpDamage: number;
      shieldAbsorbed: number;
      zone: HitZone;
      rangeBand?: RangeBand;
      attackerId: string;
      hp: number;
      maxHp: number;
      shieldHp: number;
      maxShieldHp: number;
      timestamp: number;
    }
  | {
      type: "HP_SYNC";
      players: Record<string, PlayerHpSnapshot>;
      remainingSec: number;
    }
  | {
      type: "UTILITY_EFFECT";
      utilityType: UtilityType;
      sourcePlayerId: string;
      durationMs: number;
      timestamp: number;
    }
  | {
      type: "MATCH_END";
      reason: MatchEndReason;
      winnerId: string | null;
      stats: Record<string, PlayerMatchStats>;
    }
  | {
      type: "REMATCH_STATUS";
      readyPlayerIds: string[];
      totalPlayers: number;
    }
  | {
      type: "ERROR";
      code: string;
      message: string;
    }
  | {
      type: "PONG";
      timestamp: number;
    };
