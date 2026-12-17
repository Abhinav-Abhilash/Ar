import type { HitZone, RangeBand, WeaponId } from "../game-core/weapons";

export type UtilityType = "flashbang" | "smoke" | "frag";

export type MatchEndReason = "elimination" | "timeout" | "forfeit";

export interface PlayerHpSnapshot {
  readonly hp: number;
  readonly maxHp: number;
  readonly shieldHp: number;
  readonly maxShieldHp: number;
}

export interface PlayerMatchStats {
  readonly kills: number;
  readonly deaths: number;
  readonly headshots: number;
  readonly shotsFired: number;
  readonly shotsHit: number;
  readonly accuracyPct: number;
  readonly totalDamage: number;
  readonly hpRemaining: number;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

export type OutboundMessage =
  | {
      readonly type: "CREATE_ROOM";
      readonly hp?: number;
      readonly shieldHp?: number;
      readonly durationSec?: number;
    }
  | {
      readonly type: "JOIN_ROOM";
      readonly code: string;
      readonly shieldHp?: number;
    }
  | {
      readonly type: "SET_SHIELD";
      readonly shieldHp: number;
    }
  | {
      readonly type: "START_MATCH";
      readonly code?: string;
    }
  | {
      readonly type: "SHOT_FIRED";
    }
  | {
      readonly type: "HIT_CLAIM";
      readonly weaponId: WeaponId;
      readonly damage: number;
      readonly zone: HitZone;
      readonly rangeBand: RangeBand;
      readonly timestamp: number;
    }
  | {
      readonly type: "USE_UTILITY";
      readonly utilityType: UtilityType;
      readonly timestamp: number;
    }
  | {
      readonly type: "REMATCH";
    }
  | {
      readonly type: "LEAVE_ROOM";
    }
  | {
      readonly type: "PING";
      readonly timestamp: number;
    };

export type InboundMessage =
  | {
      readonly type: "ROOM_CREATED";
      readonly code: string;
      readonly playerId: string;
      readonly maxHp: number;
      readonly durationSec: number;
    }
  | {
      readonly type: "ROOM_JOINED";
      readonly code: string;
      readonly playerId: string;
      readonly isHost: boolean;
      readonly playersCount: number;
      readonly maxHp: number;
      readonly durationSec: number;
    }
  | {
      readonly type: "PLAYER_JOINED";
      readonly code: string;
      readonly playersCount: number;
    }
  | {
      readonly type: "PLAYER_LEFT";
      readonly code: string;
      readonly playersCount: number;
    }
  | {
      readonly type: "MATCH_START";
      readonly code: string;
      readonly durationSec: number;
      readonly maxHp: number;
      readonly startedAtMs: number;
      readonly players: Record<string, PlayerHpSnapshot>;
    }
  | {
      readonly type: "DAMAGE_TAKEN";
      readonly weaponId?: string;
      readonly damage: number;
      readonly hpDamage: number;
      readonly shieldAbsorbed: number;
      readonly zone: HitZone;
      readonly rangeBand?: RangeBand;
      readonly attackerId: string;
      readonly hp: number;
      readonly maxHp: number;
      readonly shieldHp: number;
      readonly maxShieldHp: number;
      readonly timestamp: number;
    }
  | {
      readonly type: "HP_SYNC";
      readonly players: Record<string, PlayerHpSnapshot>;
      readonly remainingSec: number;
    }
  | {
      readonly type: "UTILITY_EFFECT";
      readonly utilityType: UtilityType;
      readonly sourcePlayerId: string;
      readonly durationMs: number;
      readonly timestamp: number;
    }
  | {
      readonly type: "MATCH_END";
      readonly reason: MatchEndReason;
      readonly winnerId: string | null;
      readonly stats: Record<string, PlayerMatchStats>;
    }
  | {
      readonly type: "REMATCH_STATUS";
      readonly readyPlayerIds: string[];
      readonly totalPlayers: number;
    }
  | {
      readonly type: "ERROR";
      readonly code: string;
      readonly message: string;
    }
  | {
      readonly type: "PONG";
      readonly timestamp: number;
    };

export interface MultiplayerTransport {
  getStatus(): ConnectionStatus;
  getPingMs(): number | null;
  getServerUrl(): string;
  setServerUrl(url: string): void;
  connect(): Promise<void>;
  disconnect(): void;
  createRoom(options?: {
    hp?: number;
    shieldHp?: number;
    durationSec?: number;
  }): void;
  joinRoom(code: string, shieldHp?: number): void;
  setShield(shieldHp: number): void;
  startMatch(code?: string): void;
  sendShotFired(): void;
  sendHitClaim(payload: {
    weaponId: WeaponId;
    damage: number;
    zone: HitZone;
    rangeBand: RangeBand;
    timestamp: number;
  }): void;
  sendUseUtility(utilityType: UtilityType): void;
  requestRematch(): void;
  leaveRoom(): void;
  subscribe(listener: (message: InboundMessage) => void): () => void;
  subscribeStatus(listener: (status: ConnectionStatus) => void): () => void;
  subscribePing(listener: (pingMs: number | null) => void): () => void;
}

export const DEFAULT_MULTIPLAYER_URL =
  process.env.EXPO_PUBLIC_WS_URL ?? "ws://192.168.1.100:8080";

const INITIAL_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 15000;
const PING_INTERVAL_MS = 3000;

export class MultiplayerClient implements MultiplayerTransport {
  private serverUrl: string;
  private socket: WebSocket | null = null;
  private status: ConnectionStatus = "disconnected";
  private pingMs: number | null = null;
  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private pendingConnectResolvers: {
    resolve: () => void;
    reject: (err: Error) => void;
  }[] = [];

  private messageListeners = new Set<(message: InboundMessage) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();
  private pingListeners = new Set<(pingMs: number | null) => void>();

  constructor(initialUrl: string = DEFAULT_MULTIPLAYER_URL) {
    this.serverUrl = initialUrl;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public getPingMs(): number | null {
    return this.pingMs;
  }

  public getServerUrl(): string {
    return this.serverUrl;
  }

  public setServerUrl(url: string): void {
    const trimmed = url.trim();
    if (!trimmed || trimmed === this.serverUrl) {
      return;
    }
    this.serverUrl = trimmed;
    if (this.socket) {
      this.disconnect();
    }
  }

  public connect(): Promise<void> {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }

    this.manualDisconnect = false;
    this.clearReconnectTimer();

    return new Promise((resolve, reject) => {
      this.pendingConnectResolvers.push({ resolve, reject });
      if (this.socket && this.socket.readyState === WebSocket.CONNECTING) {
        return;
      }
      this.openSocket(false);
    });
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.stopPingLoop();
    this.reconnectAttempts = 0;

    if (this.socket) {
      try {
        this.socket.close(1000, "Client disconnect");
      } catch {
        // Ignore close errors on torn-down sockets.
      }
      this.socket = null;
    }

    this.rejectPendingConnects(new Error("Disconnected by client"));
    this.setPingMs(null);
    this.setStatus("disconnected");
  }

  public createRoom(options?: {
    hp?: number;
    shieldHp?: number;
    durationSec?: number;
  }): void {
    this.send({
      type: "CREATE_ROOM",
      hp: options?.hp,
      shieldHp: options?.shieldHp,
      durationSec: options?.durationSec,
    });
  }

  public joinRoom(code: string, shieldHp?: number): void {
    this.send({
      type: "JOIN_ROOM",
      code: code.trim().toUpperCase(),
      shieldHp,
    });
  }

  public setShield(shieldHp: number): void {
    this.send({
      type: "SET_SHIELD",
      shieldHp,
    });
  }

  public startMatch(code?: string): void {
    this.send({ type: "START_MATCH", code });
  }

  public sendShotFired(): void {
    this.send({ type: "SHOT_FIRED" });
  }

  public sendHitClaim(payload: {
    weaponId: WeaponId;
    damage: number;
    zone: HitZone;
    rangeBand: RangeBand;
    timestamp: number;
  }): void {
    this.send({
      type: "HIT_CLAIM",
      weaponId: payload.weaponId,
      damage: payload.damage,
      zone: payload.zone,
      rangeBand: payload.rangeBand,
      timestamp: payload.timestamp,
    });
  }

  public sendUseUtility(utilityType: UtilityType): void {
    this.send({
      type: "USE_UTILITY",
      utilityType,
      timestamp: Date.now(),
    });
  }

  public requestRematch(): void {
    this.send({ type: "REMATCH" });
  }

  public leaveRoom(): void {
    this.send({ type: "LEAVE_ROOM" });
  }

  public subscribe(listener: (message: InboundMessage) => void): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  public subscribeStatus(
    listener: (status: ConnectionStatus) => void
  ): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public subscribePing(listener: (pingMs: number | null) => void): () => void {
    this.pingListeners.add(listener);
    return () => {
      this.pingListeners.delete(listener);
    };
  }

  private openSocket(isReconnect: boolean): void {
    this.setStatus(isReconnect ? "reconnecting" : "connecting");

    let ws: WebSocket;
    try {
      ws = new WebSocket(this.serverUrl);
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error("Invalid WebSocket URL");
      this.rejectPendingConnects(error);
      this.scheduleReconnect();
      return;
    }

    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws) {
        return;
      }
      this.reconnectAttempts = 0;
      this.setStatus("connected");
      this.startPingLoop();
      const resolvers = this.pendingConnectResolvers.splice(0);
      for (const { resolve } of resolvers) {
        resolve();
      }
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== "string") {
        return;
      }
      try {
        const parsed = JSON.parse(event.data) as InboundMessage;
        if (parsed.type === "PONG") {
          const rtt = Math.max(1, Date.now() - parsed.timestamp);
          this.setPingMs(rtt);
        }
        for (const listener of this.messageListeners) {
          listener(parsed);
        }
      } catch {
        // Ignore malformed server frames.
      }
    };

    ws.onerror = () => {
      if (this.socket !== ws) {
        return;
      }
      this.rejectPendingConnects(
        new Error(`Unable to reach relay at ${this.serverUrl}`)
      );
    };

    ws.onclose = () => {
      if (this.socket === ws) {
        this.socket = null;
      }
      this.stopPingLoop();
      this.setPingMs(null);
      this.rejectPendingConnects(new Error("WebSocket connection closed"));

      if (this.manualDisconnect) {
        this.setStatus("disconnected");
      } else {
        this.scheduleReconnect();
      }
    };
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({ type: "PING", timestamp: Date.now() });
    this.pingTimer = setInterval(() => {
      this.send({ type: "PING", timestamp: Date.now() });
    }, PING_INTERVAL_MS);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.manualDisconnect || this.reconnectTimer !== null) {
      return;
    }
    this.setStatus("reconnecting");
    const delay = Math.min(
      MAX_RECONNECT_MS,
      INITIAL_RECONNECT_MS * Math.pow(2, this.reconnectAttempts)
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualDisconnect) {
        this.openSocket(true);
      }
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private rejectPendingConnects(error: Error): void {
    if (this.pendingConnectResolvers.length === 0) {
      return;
    }
    const pending = this.pendingConnectResolvers.splice(0);
    for (const { reject } of pending) {
      reject(error);
    }
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) {
      return;
    }
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  private setPingMs(next: number | null): void {
    if (this.pingMs === next) {
      return;
    }
    this.pingMs = next;
    for (const listener of this.pingListeners) {
      listener(next);
    }
  }

  private send(payload: OutboundMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    this.socket.send(JSON.stringify(payload));
  }
}
