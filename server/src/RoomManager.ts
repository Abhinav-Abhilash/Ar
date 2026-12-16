import type { WebSocket } from "ws";
import type {
  ClientToServerMessage,
  HitZone,
  MatchEndReason,
  PlayerHpSnapshot,
  PlayerMatchStats,
  ServerToClientMessage,
} from "./types";

const DEFAULT_MAX_HP = 250;
const DEFAULT_DURATION_SEC = 180;
const MIN_FIRE_INTERVAL_MS = 55;
const MAX_ALLOWED_DAMAGE = 300;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

type RoomPhase = "lobby" | "active" | "ended";

interface PlayerSession {
  id: string;
  socket: WebSocket;
  isHost: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  totalDamage: number;
  lastHitClaimAtMs: number;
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

export class RoomManager {
  private rooms = new Map<string, RoomState>();
  private socketToPlayer = new Map<WebSocket, { roomCode: string; playerId: string }>();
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
        this.createRoom(socket, msg.hp, msg.durationSec);
        return;
      case "JOIN_ROOM":
        this.joinRoom(socket, msg.code);
        return;
      case "START_MATCH":
        this.startMatch(socket);
        return;
      case "SHOT_FIRED":
        this.recordShotFired(socket);
        return;
      case "HIT_CLAIM":
        this.handleHitClaim(socket, msg.damage, msg.zone, msg.timestamp);
        return;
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

  private createRoom(socket: WebSocket, requestedHp?: number, requestedDurationSec?: number): void {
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

    const code = this.generateRoomCode();
    const playerId = `p${this.nextPlayerSeq++}`;

    const host: PlayerSession = {
      id: playerId,
      socket,
      isHost: true,
      hp: maxHp,
      maxHp,
      kills: 0,
      deaths: 0,
      shotsFired: 0,
      shotsHit: 0,
      totalDamage: 0,
      lastHitClaimAtMs: 0,
    };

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

  private joinRoom(socket: WebSocket, rawCode: string): void {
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
    const guest: PlayerSession = {
      id: playerId,
      socket,
      isHost: false,
      hp: room.maxHp,
      maxHp: room.maxHp,
      kills: 0,
      deaths: 0,
      shotsFired: 0,
      shotsHit: 0,
      totalDamage: 0,
      lastHitClaimAtMs: 0,
    };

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
      p.shotsFired = 0;
      p.shotsHit = 0;
      p.totalDamage = 0;
      p.lastHitClaimAtMs = 0;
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
      room.remainingSec = Math.max(0, room.remainingSec - 1);

      this.broadcast(room, {
        type: "HP_SYNC",
        players: this.buildHpMap(room),
        remainingSec: room.remainingSec,
      });

      if (room.remainingSec <= 0) {
        const players = Array.from(room.players.values());
        let winnerId: string | null = null;
        if (players.length === 2) {
          if (players[0].hp > players[1].hp) {
            winnerId = players[0].id;
            players[0].kills += 1;
            players[1].deaths += 1;
          } else if (players[1].hp > players[0].hp) {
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
    rawDamage: number,
    zone: HitZone,
    timestamp: number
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
      Math.min(MAX_ALLOWED_DAMAGE, Math.round(rawDamage))
    );

    attacker.lastHitClaimAtMs = nowMs;
    attacker.shotsHit += 1;
    if (attacker.shotsFired < attacker.shotsHit) {
      attacker.shotsFired = attacker.shotsHit;
    }
    attacker.totalDamage += clampedDamage;

    victim.hp = Math.max(0, victim.hp - clampedDamage);

    this.send(victim.socket, {
      type: "DAMAGE_TAKEN",
      damage: clampedDamage,
      zone,
      attackerId: attacker.id,
      hp: victim.hp,
      maxHp: victim.maxHp,
      timestamp: timestamp || nowMs,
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
      map[p.id] = { hp: p.hp, maxHp: p.maxHp };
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
