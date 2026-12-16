import React, { useCallback, useEffect, useState } from "react";
import { DEFAULT_MAX_HP } from "../game-core/combatEngine";
import {
  ConnectionStatus,
  InboundMessage,
  MultiplayerClient,
} from "../net/MultiplayerClient";
import { CombatMode, CombatScreen } from "./CombatScreen";
import { LobbyMode, LobbyScreen } from "./LobbyScreen";

export const GameRoot: React.FC = () => {
  const [client] = useState(() => new MultiplayerClient());
  const [serverUrl, setServerUrl] = useState(() => client.getServerUrl());
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    () => client.getStatus()
  );

  const [screen, setScreen] = useState<"lobby" | "combat">("lobby");
  const [combatMode, setCombatMode] = useState<CombatMode>("solo");
  const [lobbyMode, setLobbyMode] = useState<LobbyMode>("menu");
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [playersCount, setPlayersCount] = useState(0);
  const [matchConfig, setMatchConfig] = useState({
    maxHp: DEFAULT_MAX_HP,
    durationSec: 180,
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubStatus = client.subscribeStatus(setConnectionStatus);
    const unsubMsg = client.subscribe((msg: InboundMessage) => {
      if (msg.type === "ROOM_CREATED") {
        setErrorMessage(null);
        setRoomCode(msg.code);
        setLocalPlayerId(msg.playerId);
        setPlayersCount(1);
        setLobbyMode("hosting");
        setMatchConfig({ maxHp: msg.maxHp, durationSec: msg.durationSec });
        return;
      }

      if (msg.type === "ROOM_JOINED") {
        setErrorMessage(null);
        setRoomCode(msg.code);
        setLocalPlayerId(msg.playerId);
        setPlayersCount(msg.playersCount);
        setLobbyMode(msg.isHost ? "hosting" : "joining");
        setMatchConfig({ maxHp: msg.maxHp, durationSec: msg.durationSec });
        return;
      }

      if (msg.type === "PLAYER_JOINED" || msg.type === "PLAYER_LEFT") {
        setPlayersCount(msg.playersCount);
        return;
      }

      if (msg.type === "MATCH_START") {
        setErrorMessage(null);
        setMatchConfig({ maxHp: msg.maxHp, durationSec: msg.durationSec });
        setCombatMode("multiplayer");
        setScreen("combat");
        return;
      }

      if (msg.type === "ERROR") {
        setErrorMessage(msg.message);
      }
    });

    return () => {
      unsubStatus();
      unsubMsg();
      client.disconnect();
    };
  }, [client]);

  const handleChangeServerUrl = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) {
        return;
      }
      client.setServerUrl(trimmed);
      setServerUrl(client.getServerUrl());
      setErrorMessage(null);
    },
    [client]
  );

  const handleSelectSolo = useCallback(() => {
    setErrorMessage(null);
    setCombatMode("solo");
    setScreen("combat");
  }, []);

  const handleSelectHost = useCallback(async () => {
    setErrorMessage(null);
    setLobbyMode("hosting");
    setRoomCode(null);
    setPlayersCount(0);
    try {
      await client.connect();
      client.createRoom({ hp: DEFAULT_MAX_HP, durationSec: 180 });
    } catch (err) {
      setLobbyMode("menu");
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to connect to relay."
      );
    }
  }, [client]);

  const handleSelectJoinTab = useCallback(() => {
    setErrorMessage(null);
    setRoomCode(null);
    setLobbyMode("joining");
  }, []);

  const handleSubmitJoinCode = useCallback(
    async (code: string) => {
      setErrorMessage(null);
      try {
        await client.connect();
        client.joinRoom(code);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to connect to relay."
        );
      }
    },
    [client]
  );

  const handleStartHostedMatch = useCallback(() => {
    setErrorMessage(null);
    client.startMatch(roomCode ?? undefined);
  }, [client, roomCode]);

  const handleCancelRoom = useCallback(() => {
    client.leaveRoom();
    client.disconnect();
    setRoomCode(null);
    setLocalPlayerId(null);
    setPlayersCount(0);
    setErrorMessage(null);
    setLobbyMode("menu");
  }, [client]);

  const handleExitToLobby = useCallback(() => {
    if (combatMode === "multiplayer") {
      client.leaveRoom();
      client.disconnect();
    }
    setRoomCode(null);
    setLocalPlayerId(null);
    setPlayersCount(0);
    setLobbyMode("menu");
    setScreen("lobby");
  }, [client, combatMode]);

  if (screen === "combat") {
    return (
      <CombatScreen
        mode={combatMode}
        client={combatMode === "multiplayer" ? client : undefined}
        localPlayerId={localPlayerId}
        initialMaxHp={matchConfig.maxHp}
        initialDurationSec={matchConfig.durationSec}
        onExitToLobby={handleExitToLobby}
      />
    );
  }

  return (
    <LobbyScreen
      serverUrl={serverUrl}
      connectionStatus={connectionStatus}
      lobbyMode={lobbyMode}
      roomCode={roomCode}
      playersCount={playersCount}
      errorMessage={errorMessage}
      onChangeServerUrl={handleChangeServerUrl}
      onSelectSolo={handleSelectSolo}
      onSelectHost={handleSelectHost}
      onSelectJoinTab={handleSelectJoinTab}
      onSubmitJoinCode={handleSubmitJoinCode}
      onStartHostedMatch={handleStartHostedMatch}
      onCancelRoom={handleCancelRoom}
    />
  );
};
