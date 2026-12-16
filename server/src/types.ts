export type HitZone = "HEADSHOT" | "BODY";

export type MatchEndReason = "elimination" | "timeout" | "forfeit";

export interface PlayerHpSnapshot {
  hp: number;
  maxHp: number;
}

export interface PlayerMatchStats {
  kills: number;
  deaths: number;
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
      durationSec?: number;
      playerName?: string;
    }
  | {
      type: "JOIN_ROOM";
      code: string;
      playerName?: string;
    }
  | {
      type: "START_MATCH";
      code?: string;
    }
  | {
      type: "SHOT_FIRED";
    }
  | {
      type: "HIT_CLAIM";
      damage: number;
      zone: HitZone;
      timestamp: number;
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
      damage: number;
      zone: HitZone;
      attackerId: string;
      hp: number;
      maxHp: number;
      timestamp: number;
    }
  | {
      type: "HP_SYNC";
      players: Record<string, PlayerHpSnapshot>;
      remainingSec: number;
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
