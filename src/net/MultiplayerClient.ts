import type { HitZone } from "../game-core/weapons";

export type MatchEndReason = "elimination" | "timeout" | "forfeit";

export interface PlayerHpSnapshot {
  readonly hp: number;
  readonly maxHp: number;
}

export interface PlayerMatchStats {
  readonly kills: number;
  readonly deaths: number;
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
      readonly durationSec?: number;
    }
  | {
      readonly type: "JOIN_ROOM";
      readonly code: string;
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
      readonly damage: number;
      readonly zone: HitZone;
      readonly timestamp: number;
    }
  | {
      readonly type: "REMATCH_REQUEST";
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
      readonly damage: number;
      readonly zone: HitZone;
      readonly attackerId: string;
      readonly hp: number;
      readonly maxHp: number;
      readonly timestamp: number;
    }
  | {
      readonly type: "HP_SYNC";
      readonly players: Record<string, PlayerHpSnapshot>;
      readonly remainingSec: number;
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
  getServerUrl(): string;
  setServerUrl(url: string): void;
  connect(): Promise<void>;
  disconnect(): void;
  createRoom(options?: { hp?: number; durationSec?: number }): void;
  joinRoom(code: string): void;
  startMatch(code?: string): void;
  sendShotFired(): void;
  sendHitClaim(payload: {
    damage: number;
    zone: HitZone;
    timestamp: number;
  }): void;
  requestRematch(): void;
  leaveRoom(): void;
  subscribe(listener: (message: InboundMessage) => void): () => void;
  subscribeStatus(listener: (status: ConnectionStatus) => void): () => void;
}

export const DEFAULT_MULTIPLAYER_URL =
  process.env.EXPO_PUBLIC_WS_URL ?? "ws://192.168.1.100:8080";

const INITIAL_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 15000;

export class MultiplayerClient implements MultiplayerTransport {
  private serverUrl: string;
  private socket: WebSocket | null = null;
  private status: ConnectionStatus = "disconnected";
  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingConnectResolvers: {
    resolve: () => void;
    reject: (err: Error) => void;
  }[] = [];

  private messageListeners = new Set<(message: InboundMessage) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  constructor(initialUrl: string = DEFAULT_MULTIPLAYER_URL) {
    this.serverUrl = initialUrl;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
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
    this.setStatus("disconnected");
  }

  public createRoom(options?: { hp?: number; durationSec?: number }): void {
    this.send({
      type: "CREATE_ROOM",
      hp: options?.hp,
      durationSec: options?.durationSec,
    });
  }

  public joinRoom(code: string): void {
    this.send({
      type: "JOIN_ROOM",
      code: code.trim().toUpperCase(),
    });
  }

  public startMatch(code?: string): void {
    this.send({ type: "START_MATCH", code });
  }

  public sendShotFired(): void {
    this.send({ type: "SHOT_FIRED" });
  }

  public sendHitClaim(payload: {
    damage: number;
    zone: HitZone;
    timestamp: number;
  }): void {
    this.send({
      type: "HIT_CLAIM",
      damage: payload.damage,
      zone: payload.zone,
      timestamp: payload.timestamp,
    });
  }

  public requestRematch(): void {
    this.send({ type: "REMATCH_REQUEST" });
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
      this.rejectPendingConnects(new Error("WebSocket connection closed"));

      if (this.manualDisconnect) {
        this.setStatus("disconnected");
      } else {
        this.scheduleReconnect();
      }
    };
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

  private send(payload: OutboundMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    this.socket.send(JSON.stringify(payload));
  }
}
