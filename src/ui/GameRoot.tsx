import React, { useCallback, useEffect, useState } from "react";
import { DEFAULT_MAX_HP } from "../game-core/combatEngine";
import {
  DEFAULT_PRIMARY_WEAPON_ID,
  DEFAULT_SIDEARM_WEAPON_ID,
  ShieldId,
  SHIELDS,
  WeaponId,
  WEAPONS,
} from "../game-core/weapons";
import {
  ConnectionStatus,
  InboundMessage,
  MultiplayerClient,
} from "../net/MultiplayerClient";
import { ArmoryMenu } from "./ArmoryMenu";
import { CombatMode, CombatScreen } from "./CombatScreen";
import { LobbyMode, LobbyScreen } from "./LobbyScreen";

export const GameRoot: React.FC = () => {
  const [client] = useState(() => new MultiplayerClient());
  const [serverUrl, setServerUrl] = useState(() => client.getServerUrl());
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    () => client.getStatus()
  );
  const [pingMs, setPingMs] = useState<number | null>(() =>
    client.getPingMs()
  );

  const [primaryWeaponId, setPrimaryWeaponId] = useState<WeaponId>(
    DEFAULT_PRIMARY_WEAPON_ID
  );
  const [sidearmWeaponId, setSidearmWeaponId] = useState<WeaponId>(
    DEFAULT_SIDEARM_WEAPON_ID
  );
  const [shieldId, setShieldId] = useState<ShieldId | null>("lightShield");
  const [isArmoryOpen, setIsArmoryOpen] = useState(false);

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
    const unsubPing = client.subscribePing(setPingMs);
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
        setIsArmoryOpen(false);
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
      unsubPing();
      unsubMsg();
      client.disconnect();
    };
  }, [client]);

  const equippedShieldHp = shieldId ? SHIELDS[shieldId].shieldHp : 0;

  const handleEquipWeapon = useCallback((weaponId: WeaponId) => {
    if (WEAPONS[weaponId].category === "sidearm") {
      setSidearmWeaponId(weaponId);
    } else {
      setPrimaryWeaponId(weaponId);
    }
  }, []);

  const handleEquipShield = useCallback(
    (nextShieldId: ShieldId | null) => {
      setShieldId(nextShieldId);
      const nextHp = nextShieldId ? SHIELDS[nextShieldId].shieldHp : 0;
      if (connectionStatus === "connected") {
        client.setShield(nextHp);
      }
    },
    [client, connectionStatus]
  );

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

  const handleSelectDroneWaves = useCallback(() => {
    setErrorMessage(null);
    setCombatMode("drone_waves");
    setScreen("combat");
  }, []);

  const handleSelectHost = useCallback(async () => {
    setErrorMessage(null);
    setLobbyMode("hosting");
    setRoomCode(null);
    setPlayersCount(0);
    try {
      await client.connect();
      client.createRoom({
        hp: DEFAULT_MAX_HP,
        shieldHp: equippedShieldHp,
        durationSec: 180,
      });
    } catch (err) {
      setLobbyMode("menu");
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to connect to relay."
      );
    }
  }, [client, equippedShieldHp]);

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
        client.joinRoom(code, equippedShieldHp);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to connect to relay."
        );
      }
    },
    [client, equippedShieldHp]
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
        initialPrimaryWeaponId={primaryWeaponId}
        initialSidearmWeaponId={sidearmWeaponId}
        initialShieldId={shieldId}
        onExitToLobby={handleExitToLobby}
      />
    );
  }

  return (
    <>
      <LobbyScreen
        serverUrl={serverUrl}
        connectionStatus={connectionStatus}
        pingMs={pingMs}
        lobbyMode={lobbyMode}
        roomCode={roomCode}
        playersCount={playersCount}
        errorMessage={errorMessage}
        primaryWeaponId={primaryWeaponId}
        sidearmWeaponId={sidearmWeaponId}
        shieldId={shieldId}
        onOpenArmory={() => setIsArmoryOpen(true)}
        onChangeServerUrl={handleChangeServerUrl}
        onSelectSolo={handleSelectSolo}
        onSelectDroneWaves={handleSelectDroneWaves}
        onSelectHost={handleSelectHost}
        onSelectJoinTab={handleSelectJoinTab}
        onSubmitJoinCode={handleSubmitJoinCode}
        onStartHostedMatch={handleStartHostedMatch}
        onCancelRoom={handleCancelRoom}
      />
      <ArmoryMenu
        visible={isArmoryOpen}
        primaryWeaponId={primaryWeaponId}
        sidearmWeaponId={sidearmWeaponId}
        equippedShieldId={shieldId}
        onEquipWeapon={handleEquipWeapon}
        onEquipShield={handleEquipShield}
        onDeploy={() => setIsArmoryOpen(false)}
      />
    </>
  );
};
