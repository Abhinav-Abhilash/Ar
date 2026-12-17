import type { WebSocket } from "ws";
import type {
  ClientToServerMessage,
  HitZone,
  MatchEndReason,
  PlayerHpSnapshot,
  PlayerMatchStats,
  RangeBand,
  ServerToClientMessage,
  UtilityType,
} from "./types";

const DEFAULT_MAX_HP = 250;
const DEFAULT_DURATION_SEC = 180;
const MIN_FIRE_INTERVAL_MS = 55;
const MAX_ALLOWED_DAMAGE = 300;
const SHIELD_ABSORPTION_RATE = 0.66;
const REGEN_DELAY_MS = 4500;
const REGEN_HP_PER_SEC = 12;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const UTILITY_COOLDOWN_MS: Record<UtilityType, number> = {
  flashbang: 14000,
  smoke: 16000,
  frag: 18000,
};

const UTILITY_DURATION_MS: Record<UtilityType, number> = {
  flashbang: 2200,
  smoke: 7000,
  frag: 900,
};

type RoomPhase = "lobby" | "active" | "ended";

interface PlayerSession {
  id: string;
  socket: WebSocket;
  isHost: boolean;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  totalDamage: number;
  lastHitClaimAtMs: number;
  lastDamagedAtMs: number;
  utilityReadyAtMs: Record<UtilityType, number>;
}

interface RoomState {
  code: string;
  phase: RoomPhase;
  maxHp: number;
  durationSec: number;
  remainingSec: number;
  players: Map<string, PlayerSession>;
  rematchReady: Set<string>;
  timerHandle: ReturnType<typeof setInterval> | null;
}

function clampShieldHp(requested?: number): number {
  if (typeof requested !== "number" || !Number.isFinite(requested)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(requested)));
}

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private socketToPlayer = new Map<
    WebSocket,
    { roomCode: string; playerId: string }
  >();
  private nextPlayerSeq = 1;

  public handleMessage(socket: WebSocket, raw: string): void {
    let msg: ClientToServerMessage;
    try {
      msg = JSON.parse(raw) as ClientToServerMessage;
    } catch {
      this.send(socket, {
        type: "ERROR",
        code: "INVALID_JSON",
        message: "Malformed JSON payload.",
      });
      return;
    }

    switch (msg.type) {
      case "PING":
        this.send(socket, { type: "PONG", timestamp: msg.timestamp });
        return;
      case "CREATE_ROOM":
        this.createRoom(socket, msg.hp, msg.durationSec, msg.shieldHp);
        return;
      case "JOIN_ROOM":
        this.joinRoom(socket, msg.code, msg.shieldHp);
        return;
      case "SET_SHIELD":
        this.setPlayerShield(socket, msg.shieldHp);
        return;
      case "START_MATCH":
        this.startMatch(socket);
        return;
      case "SHOT_FIRED":
        this.recordShotFired(socket);
        return;
      case "HIT_CLAIM":
        this.handleHitClaim(socket, {
          weaponId: msg.weaponId,
          rawDamage: msg.damage,
          zone: msg.zone,
          rangeBand: msg.rangeBand,
          timestamp: msg.timestamp,
        });
        return;
      case "USE_UTILITY":
        this.handleUseUtility(socket, msg.utilityType, msg.timestamp);
        return;
      case "REMATCH":
      case "REMATCH_REQUEST":
        this.handleRematchRequest(socket);
        return;
      case "LEAVE_ROOM":
        this.handleDisconnect(socket);
        return;
      default:
        this.send(socket, {
          type: "ERROR",
          code: "UNKNOWN_EVENT",
          message: "Unsupported event type.",
        });
    }
  }

  public handleDisconnect(socket: WebSocket): void {
    const binding = this.socketToPlayer.get(socket);
    if (!binding) {
      return;
    }
    this.socketToPlayer.delete(socket);

    const room = this.rooms.get(binding.roomCode);
    if (!room) {
      return;
    }

    const leaving = room.players.get(binding.playerId);
    room.players.delete(binding.playerId);
    room.rematchReady.delete(binding.playerId);

    if (room.players.size === 0) {
      this.clearRoomTimer(room);
      this.rooms.delete(room.code);
      return;
    }

    const remaining = Array.from(room.players.values())[0];
    if (leaving?.isHost && remaining) {
      remaining.isHost = true;
    }

    if (room.phase === "active" && remaining) {
      remaining.kills += 1;
      this.endMatch(room, "forfeit", remaining.id);
      return;
    }

    this.broadcast(room, {
      type: "PLAYER_LEFT",
      code: room.code,
      playersCount: room.players.size,
    });
  }

  private createRoom(
    socket: WebSocket,
    requestedHp?: number,
    requestedDurationSec?: number,
    requestedShieldHp?: number
  ): void {
    this.handleDisconnect(socket);

    const maxHp =
      typeof requestedHp === "number" && requestedHp >= 50 && requestedHp <= 1000
        ? Math.round(requestedHp)
        : DEFAULT_MAX_HP;

    const durationSec =
      typeof requestedDurationSec === "number" &&
      requestedDurationSec >= 30 &&
      requestedDurationSec <= 900
        ? Math.round(requestedDurationSec)
        : DEFAULT_DURATION_SEC;

    const shieldHp = clampShieldHp(requestedShieldHp);
    const code = this.generateRoomCode();
    const playerId = `p${this.nextPlayerSeq++}`;

    const host = this.createPlayerSession(
      playerId,
      socket,
      true,
      maxHp,
      shieldHp
    );

    const room: RoomState = {
      code,
      phase: "lobby",
      maxHp,
      durationSec,
      remainingSec: durationSec,
      players: new Map([[playerId, host]]),
      rematchReady: new Set(),
      timerHandle: null,
    };

    this.rooms.set(code, room);
    this.socketToPlayer.set(socket, { roomCode: code, playerId });

    this.send(socket, {
      type: "ROOM_CREATED",
      code,
      playerId,
      maxHp,
      durationSec,
    });
  }

  private joinRoom(
    socket: WebSocket,
    rawCode: string,
    requestedShieldHp?: number
  ): void {
    this.handleDisconnect(socket);

    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.send(socket, {
        type: "ERROR",
        code: "ROOM_NOT_FOUND",
        message: `Room ${code} does not exist.`,
      });
      return;
    }

    if (room.players.size >= 2) {
      this.send(socket, {
        type: "ERROR",
        code: "ROOM_FULL",
        message: `Room ${code} already has 2 players.`,
      });
      return;
    }

    if (room.phase === "active") {
      this.send(socket, {
        type: "ERROR",
        code: "MATCH_IN_PROGRESS",
        message: "Cannot join while a match is active.",
      });
      return;
    }

    const playerId = `p${this.nextPlayerSeq++}`;
    const shieldHp = clampShieldHp(requestedShieldHp);
    const guest = this.createPlayerSession(
      playerId,
      socket,
      false,
      room.maxHp,
      shieldHp
    );

    room.players.set(playerId, guest);
    this.socketToPlayer.set(socket, { roomCode: code, playerId });

    this.send(socket, {
      type: "ROOM_JOINED",
      code,
      playerId,
      isHost: false,
      playersCount: room.players.size,
      maxHp: room.maxHp,
      durationSec: room.durationSec,
    });

    for (const player of room.players.values()) {
      if (player.id !== playerId) {
        this.send(player.socket, {
          type: "PLAYER_JOINED",
          code,
          playersCount: room.players.size,
        });
      }
    }
  }

  private setPlayerShield(socket: WebSocket, requestedShieldHp: number): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player } = context;
    const nextShield = clampShieldHp(requestedShieldHp);
    player.maxShieldHp = nextShield;
    player.shieldHp = nextShield;

    if (room.phase === "active") {
      this.broadcast(room, {
        type: "HP_SYNC",
        players: this.buildHpMap(room),
        remainingSec: room.remainingSec,
      });
    }
  }

  private createPlayerSession(
    id: string,
    socket: WebSocket,
    isHost: boolean,
    maxHp: number,
    shieldHp: number
  ): PlayerSession {
    return {
      id,
      socket,
      isHost,
      hp: maxHp,
      maxHp,
      shieldHp,
      maxShieldHp: shieldHp,
      kills: 0,
      deaths: 0,
      headshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      totalDamage: 0,
      lastHitClaimAtMs: 0,
      lastDamagedAtMs: 0,
      utilityReadyAtMs: { flashbang: 0, smoke: 0, frag: 0 },
    };
  }

  private startMatch(socket: WebSocket): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player } = context;

    if (!player.isHost) {
      this.send(socket, {
        type: "ERROR",
        code: "NOT_HOST",
        message: "Only the host can start the match.",
      });
      return;
    }

    if (room.players.size < 2) {
      this.send(socket, {
        type: "ERROR",
        code: "WAITING_FOR_OPPONENT",
        message: "Need 2 players in the room to start.",
      });
      return;
    }

    this.beginMatch(room);
  }

  private beginMatch(room: RoomState): void {
    this.clearRoomTimer(room);
    room.phase = "active";
    room.remainingSec = room.durationSec;
    room.rematchReady.clear();

    for (const p of room.players.values()) {
      p.hp = room.maxHp;
      p.maxHp = room.maxHp;
      p.shieldHp = p.maxShieldHp;
      p.headshots = 0;
      p.shotsFired = 0;
      p.shotsHit = 0;
      p.totalDamage = 0;
      p.lastHitClaimAtMs = 0;
      p.lastDamagedAtMs = 0;
      p.utilityReadyAtMs = { flashbang: 0, smoke: 0, frag: 0 };
    }

    this.broadcast(room, {
      type: "MATCH_START",
      code: room.code,
      durationSec: room.durationSec,
      maxHp: room.maxHp,
      startedAtMs: Date.now(),
      players: this.buildHpMap(room),
    });

    room.timerHandle = setInterval(() => {
      if (room.phase !== "active") {
        this.clearRoomTimer(room);
        return;
      }

      const nowMs = Date.now();
      room.remainingSec = Math.max(0, room.remainingSec - 1);

      // Out-of-combat HP auto-regeneration after 4.5s without taking damage
      for (const p of room.players.values()) {
        if (
          p.hp > 0 &&
          p.hp < p.maxHp &&
          p.lastDamagedAtMs > 0 &&
          nowMs - p.lastDamagedAtMs >= REGEN_DELAY_MS
        ) {
          p.hp = Math.min(p.maxHp, p.hp + REGEN_HP_PER_SEC);
        }
      }

      this.broadcast(room, {
        type: "HP_SYNC",
        players: this.buildHpMap(room),
        remainingSec: room.remainingSec,
      });

      if (room.remainingSec <= 0) {
        const players = Array.from(room.players.values());
        let winnerId: string | null = null;
        if (players.length === 2) {
          const p0Effective = players[0].hp + players[0].shieldHp;
          const p1Effective = players[1].hp + players[1].shieldHp;
          if (p0Effective > p1Effective) {
            winnerId = players[0].id;
            players[0].kills += 1;
            players[1].deaths += 1;
          } else if (p1Effective > p0Effective) {
            winnerId = players[1].id;
            players[1].kills += 1;
            players[0].deaths += 1;
          }
        }
        this.endMatch(room, "timeout", winnerId);
      }
    }, 1000);
  }

  private recordShotFired(socket: WebSocket): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player } = context;
    if (room.phase !== "active" || player.hp <= 0) {
      return;
    }
    player.shotsFired += 1;
  }

  private handleHitClaim(
    socket: WebSocket,
    payload: {
      weaponId?: string;
      rawDamage: number;
      zone: HitZone;
      rangeBand?: RangeBand;
      timestamp: number;
    }
  ): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player: attacker } = context;

    if (room.phase !== "active" || attacker.hp <= 0) {
      return;
    }

    const nowMs = Date.now();
    if (
      attacker.lastHitClaimAtMs > 0 &&
      nowMs - attacker.lastHitClaimAtMs < MIN_FIRE_INTERVAL_MS
    ) {
      return;
    }

    const victim = Array.from(room.players.values()).find(
      (p) => p.id !== attacker.id
    );
    if (!victim || victim.hp <= 0) {
      return;
    }

    const clampedDamage = Math.max(
      1,
      Math.min(MAX_ALLOWED_DAMAGE, Math.round(payload.rawDamage))
    );

    // Authoritative 66% shield / 34% HP split
    const shieldAbsorbed =
      victim.shieldHp > 0
        ? Math.min(
            victim.shieldHp,
            Math.round(clampedDamage * SHIELD_ABSORPTION_RATE)
          )
        : 0;
    const hpDamage = Math.max(0, clampedDamage - shieldAbsorbed);

    attacker.lastHitClaimAtMs = nowMs;
    attacker.shotsHit += 1;
    if (payload.zone === "HEADSHOT") {
      attacker.headshots += 1;
    }
    if (attacker.shotsFired < attacker.shotsHit) {
      attacker.shotsFired = attacker.shotsHit;
    }
    attacker.totalDamage += clampedDamage;

    victim.shieldHp = Math.max(0, victim.shieldHp - shieldAbsorbed);
    victim.hp = Math.max(0, victim.hp - hpDamage);
    victim.lastDamagedAtMs = nowMs;

    this.send(victim.socket, {
      type: "DAMAGE_TAKEN",
      weaponId: payload.weaponId,
      damage: clampedDamage,
      hpDamage,
      shieldAbsorbed,
      zone: payload.zone,
      rangeBand: payload.rangeBand,
      attackerId: attacker.id,
      hp: victim.hp,
      maxHp: victim.maxHp,
      shieldHp: victim.shieldHp,
      maxShieldHp: victim.maxShieldHp,
      timestamp: payload.timestamp || nowMs,
    });

    this.broadcast(room, {
      type: "HP_SYNC",
      players: this.buildHpMap(room),
      remainingSec: room.remainingSec,
    });

    if (victim.hp <= 0) {
      attacker.kills += 1;
      victim.deaths += 1;
      this.endMatch(room, "elimination", attacker.id);
    }
  }

  private handleUseUtility(
    socket: WebSocket,
    utilityType: UtilityType,
    timestamp?: number
  ): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player } = context;
    if (room.phase !== "active" || player.hp <= 0) {
      return;
    }

    const nowMs = Date.now();
    const readyAt = player.utilityReadyAtMs[utilityType] ?? 0;
    if (nowMs < readyAt) {
      return;
    }

    player.utilityReadyAtMs[utilityType] =
      nowMs + UTILITY_COOLDOWN_MS[utilityType];

    this.broadcast(room, {
      type: "UTILITY_EFFECT",
      utilityType,
      sourcePlayerId: player.id,
      durationMs: UTILITY_DURATION_MS[utilityType],
      timestamp: timestamp || nowMs,
    });
  }

  private handleRematchRequest(socket: WebSocket): void {
    const context = this.getPlayerAndRoom(socket);
    if (!context) {
      return;
    }
    const { room, player } = context;
    if (room.phase !== "ended") {
      return;
    }

    room.rematchReady.add(player.id);
    this.broadcast(room, {
      type: "REMATCH_STATUS",
      readyPlayerIds: Array.from(room.rematchReady),
      totalPlayers: room.players.size,
    });

    if (room.players.size === 2 && room.rematchReady.size >= 2) {
      this.beginMatch(room);
    }
  }

  private endMatch(
    room: RoomState,
    reason: MatchEndReason,
    winnerId: string | null
  ): void {
    this.clearRoomTimer(room);
    room.phase = "ended";
    room.rematchReady.clear();

    const stats: Record<string, PlayerMatchStats> = {};
    for (const p of room.players.values()) {
      const accuracyPct =
        p.shotsFired > 0 ? Math.round((p.shotsHit / p.shotsFired) * 100) : 0;
      stats[p.id] = {
        kills: p.kills,
        deaths: p.deaths,
        headshots: p.headshots,
        shotsFired: p.shotsFired,
        shotsHit: p.shotsHit,
        accuracyPct,
        totalDamage: p.totalDamage,
        hpRemaining: p.hp,
      };
    }

    this.broadcast(room, {
      type: "MATCH_END",
      reason,
      winnerId,
      stats,
    });
  }

  private buildHpMap(room: RoomState): Record<string, PlayerHpSnapshot> {
    const map: Record<string, PlayerHpSnapshot> = {};
    for (const p of room.players.values()) {
      map[p.id] = {
        hp: p.hp,
        maxHp: p.maxHp,
        shieldHp: p.shieldHp,
        maxShieldHp: p.maxShieldHp,
      };
    }
    return map;
  }

  private getPlayerAndRoom(
    socket: WebSocket
  ): { room: RoomState; player: PlayerSession } | null {
    const binding = this.socketToPlayer.get(socket);
    if (!binding) {
      return null;
    }
    const room = this.rooms.get(binding.roomCode);
    const player = room?.players.get(binding.playerId);
    if (!room || !player) {
      return null;
    }
    return { room, player };
  }

  private clearRoomTimer(room: RoomState): void {
    if (room.timerHandle !== null) {
      clearInterval(room.timerHandle);
      room.timerHandle = null;
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      let code = "";
      for (let i = 0; i < 4; i += 1) {
        const idx = Math.floor(Math.random() * ROOM_CODE_CHARS.length);
        code += ROOM_CODE_CHARS[idx];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    return `${Date.now()}`.slice(-4);
  }

  private broadcast(room: RoomState, payload: ServerToClientMessage): void {
    const encoded = JSON.stringify(payload);
    for (const player of room.players.values()) {
      if (player.socket.readyState === player.socket.OPEN) {
        player.socket.send(encoded);
      }
    }
  }

  private send(socket: WebSocket, payload: ServerToClientMessage): void {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }
}
