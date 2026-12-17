import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import * as Haptics from "expo-haptics";
import {
  ViroARSceneNavigator,
  ViroObjectDetector,
} from "@reactvision/react-viro";
import type { ViroDetectionEvent } from "@reactvision/react-viro";
import CombatARScene, {
  CombatSceneAppProps,
  DepthCoverProbeFn,
  SpawnTracerFn,
} from "../ar-scene/CombatARScene";
import type {
  DroneWaveHudState,
  DroneWavesBridge,
  OffScreenDroneIndicator,
} from "../ar-scene/DroneEntities";
import {
  disposeSoundManager,
  initSoundSession,
  playEquipSound,
  playFireSound,
  playReloadCompleteSound,
  playReloadStartSound,
  playSlideLockSound,
} from "../audio/SoundManager";
import {
  applyDronePerk,
  applyIncomingDamage,
  CombatState,
  createCombatState,
  DEFAULT_MAX_HP,
  equipShield,
  equipWeapon,
  getAccuracyRatio,
  grantMagazine,
  isAmmoLowOrEmpty,
  LoadoutSlot,
  recordHitConfirmed,
  recoverRecoil,
  startReload,
  switchLoadoutSlot,
  syncAuthoritativeHp,
  tickCombatState,
  toggleAiming,
  tryFireWeapon,
  updateShooterSpeed,
} from "../game-core/combatEngine";
import type { DroneArchetype, DronePerkSpec } from "../game-core/droneWaves";
import {
  DEFAULT_PRIMARY_WEAPON_ID,
  DEFAULT_SIDEARM_WEAPON_ID,
  evaluateZoneDamage,
  getFireIntervalMs,
  HitZone,
  isFullScreenScope,
  RangeBand,
  ShieldId,
  SHIELDS,
  WEAPONS,
  WeaponId,
} from "../game-core/weapons";
import type {
  InboundMessage,
  MultiplayerTransport,
  PlayerHpSnapshot,
  PlayerMatchStats,
} from "../net/MultiplayerClient";
import { PrecisionTier, resolveDeviceTier } from "../settings/deviceTier";
import {
  classifyRangeBandFromMeters,
  evaluateHitCheck,
  ScreenPoint,
} from "../vision/hitCheck";
import { PersonTracker, TrackedPerson } from "../vision/PersonTracker";
import { ArmoryMenu } from "./ArmoryMenu";
import {
  DEFAULT_CROSSHAIR_COLOR,
  DEFAULT_CROSSHAIR_ID,
  type CrosshairId,
} from "./crosshairs";
import {
  CrosshairOverlay,
  DamagePopup,
  DebugDepthReadout,
  HitMarkerState,
} from "./CrosshairOverlay";
import { DamageVignette } from "./DamageVignette";
import { FlashbangOverlay } from "./FlashbangOverlay";
import { MatchSummary, MatchSummaryModal } from "./MatchSummaryModal";
import { ScopeOverlay } from "./ScopeOverlay";
import { TacticalHud, TacticalStatusBadge } from "./TacticalHud";

const BURST_WINDOW_MS = 1100;
const BURST_ROUND_INTERVAL_MS = 70;
const POPUP_LIFETIME_MS = 680;
const MAG_BANNER_DURATION_MS = 1600;
const TARGET_PROMPT_DURATION_MS = 1400;
const FLASH_COOLDOWN_MS = 14000;
const SMOKE_COOLDOWN_MS = 16000;
const SMOKE_DURATION_MS = 7000;

export type CombatMode = "solo" | "multiplayer" | "drone_waves";

export interface CombatScreenProps {
  readonly mode: CombatMode;
  readonly client?: MultiplayerTransport;
  readonly localPlayerId?: string | null;
  readonly initialMaxHp?: number;
  readonly initialDurationSec?: number;
  readonly initialPrimaryWeaponId?: WeaponId;
  readonly initialSidearmWeaponId?: WeaponId;
  readonly initialShieldId?: ShieldId | null;
  readonly onExitToLobby: () => void;
}

export const CombatScreen: React.FC<CombatScreenProps> = ({
  mode,
  client,
  localPlayerId = null,
  initialMaxHp = DEFAULT_MAX_HP,
  initialDurationSec = 180,
  initialPrimaryWeaponId = DEFAULT_PRIMARY_WEAPON_ID,
  initialSidearmWeaponId = DEFAULT_SIDEARM_WEAPON_ID,
  initialShieldId = null,
  onExitToLobby,
}) => {
  const { width, height } = useWindowDimensions();
  const isMultiplayer = mode === "multiplayer";
  const isDroneWaves = mode === "drone_waves";

  const [precisionTier, setPrecisionTier] = useState<PrecisionTier>("auto");
  const [crosshairId, setCrosshairId] =
    useState<CrosshairId>(DEFAULT_CROSSHAIR_ID);
  const [crosshairColor, setCrosshairColor] = useState<string>(
    DEFAULT_CROSSHAIR_COLOR
  );
  const [isDepthReady, setIsDepthReady] = useState(false);
  const tierSettings = useMemo(
    () => resolveDeviceTier(precisionTier, isDepthReady),
    [precisionTier, isDepthReady]
  );
  const tierSettingsRef = useRef(tierSettings);
  useEffect(() => {
    tierSettingsRef.current = tierSettings;
  }, [tierSettings]);

  const depthProbeRef = useRef<DepthCoverProbeFn | null>(null);
  const lastDepthMetersBySlotRef = useRef<Map<string, number>>(new Map());
  const tracerSpawnerRef = useRef<SpawnTracerFn | null>(null);
  const droneBridgeRef = useRef<DroneWavesBridge | null>(null);
  const [droneWaveHud, setDroneWaveHud] = useState<DroneWaveHudState | null>(
    isDroneWaves
      ? { wave: 1, remaining: 3, total: 3, bossActive: false, phase: "combat" }
      : null
  );
  const [droneKills, setDroneKills] = useState(0);
  const [droneResetSeq, setDroneResetSeq] = useState(0);
  const [offScreenIndicators, setOffScreenIndicators] = useState<
    OffScreenDroneIndicator[]
  >([]);
  const [debugDepthReadout, setDebugDepthReadout] =
    useState<DebugDepthReadout | null>(null);
  const [tempBannerText, setTempBannerText] = useState<string | null>(null);
  const tempBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [combat, setCombat] = useState<CombatState>(() =>
    createCombatState(
      initialPrimaryWeaponId,
      initialMaxHp,
      initialSidearmWeaponId,
      initialShieldId
    )
  );
  const combatRef = useRef<CombatState>(combat);

  const [fireSequence, setFireSequence] = useState(0);
  const [matchSeconds, setMatchSeconds] = useState(
    isMultiplayer ? initialDurationSec : 0
  );
  const [pingMs, setPingMs] = useState<number | null>(() =>
    client?.getPingMs() ?? null
  );
  const [opponentHp, setOpponentHp] = useState<PlayerHpSnapshot | null>(
    isMultiplayer
      ? {
          hp: initialMaxHp,
          maxHp: initialMaxHp,
          shieldHp: 0,
          maxShieldHp: 0,
        }
      : null
  );
  const [damagePulseId, setDamagePulseId] = useState(0);
  const [flashPulseId, setFlashPulseId] = useState(0);
  const [smokeActive, setSmokeActive] = useState(false);
  const [smokeTriggerId, setSmokeTriggerId] = useState(0);

  const [flashCooldownMsLeft, setFlashCooldownMsLeft] = useState(0);
  const [smokeCooldownMsLeft, setSmokeCooldownMsLeft] = useState(0);
  const flashReadyAtMsRef = useRef(0);
  const smokeReadyAtMsRef = useRef(0);

  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [rematchRequested, setRematchRequested] = useState(false);
  const [rematchReadyCount, setRematchReadyCount] = useState(0);
  const [rematchTotalPlayers, setRematchTotalPlayers] = useState(2);

  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(isPaused);

  const [isArmoryOpen, setIsArmoryOpen] = useState(false);
  const isArmoryOpenRef = useRef(isArmoryOpen);

  const [showDebugBoxes, setShowDebugBoxes] = useState(false);
  const showDebugBoxesRef = useRef(showDebugBoxes);

  const [trackedPeople, setTrackedPeople] = useState<TrackedPerson[]>([]);
  const trackedPeopleRef = useRef<TrackedPerson[]>([]);

  const [hitMarker, setHitMarker] = useState<HitMarkerState | null>(null);
  const [damagePopups, setDamagePopups] = useState<DamagePopup[]>([]);
  const [floorScanProgress, setFloorScanProgress] = useState(0);
  const [showMagBanner, setShowMagBanner] = useState(false);
  const [showKeepTarget, setShowKeepTarget] = useState(false);

  const trackerRef = useRef<PersonTracker>(new PersonTracker());
  const autoFireTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const burstTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const magTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepTargetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const smokeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextIdRef = useRef(1);
  const burstRef = useRef<{
    slotId: string | null;
    total: number;
    lastHitAtMs: number;
  }>({ slotId: null, total: 0, lastHitAtMs: 0 });

  const viewportRef = useRef({ width, height });

  useEffect(() => {
    combatRef.current = combat;
  }, [combat]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    isArmoryOpenRef.current = isArmoryOpen;
  }, [isArmoryOpen]);

  useEffect(() => {
    showDebugBoxesRef.current = showDebugBoxes;
  }, [showDebugBoxes]);

  useEffect(() => {
    viewportRef.current = { width, height };
  }, [width, height]);

  const clearBurstTimers = useCallback(() => {
    for (const timer of burstTimersRef.current) {
      clearTimeout(timer);
    }
    burstTimersRef.current = [];
  }, []);

  const stopAutoFire = useCallback(() => {
    if (autoFireTimerRef.current !== null) {
      clearInterval(autoFireTimerRef.current);
      autoFireTimerRef.current = null;
    }
    clearBurstTimers();
  }, [clearBurstTimers]);

  const triggerMagBanner = useCallback(() => {
    if (magTimerRef.current !== null) {
      clearTimeout(magTimerRef.current);
    }
    setShowMagBanner(true);
    magTimerRef.current = setTimeout(() => {
      magTimerRef.current = null;
      setShowMagBanner(false);
    }, MAG_BANNER_DURATION_MS);
  }, []);

  const triggerKeepTargetPrompt = useCallback(() => {
    if (keepTargetTimerRef.current !== null) {
      clearTimeout(keepTargetTimerRef.current);
    }
    setShowKeepTarget(true);
    keepTargetTimerRef.current = setTimeout(() => {
      keepTargetTimerRef.current = null;
      setShowKeepTarget(false);
    }, TARGET_PROMPT_DURATION_MS);
  }, []);

  const activateSmokeCloud = useCallback((durationMs: number) => {
    if (smokeTimerRef.current !== null) {
      clearTimeout(smokeTimerRef.current);
    }
    setSmokeTriggerId((id) => id + 1);
    setSmokeActive(true);
    smokeTimerRef.current = setTimeout(() => {
      smokeTimerRef.current = null;
      setSmokeActive(false);
    }, durationMs);
  }, []);

  useEffect(() => {
    void initSoundSession();
    return () => {
      stopAutoFire();
      disposeSoundManager();
      if (magTimerRef.current !== null) {
        clearTimeout(magTimerRef.current);
      }
      if (keepTargetTimerRef.current !== null) {
        clearTimeout(keepTargetTimerRef.current);
      }
      if (smokeTimerRef.current !== null) {
        clearTimeout(smokeTimerRef.current);
      }
      if (tempBannerTimerRef.current !== null) {
        clearTimeout(tempBannerTimerRef.current);
      }
    };
  }, [stopAutoFire]);

  const triggerTempBanner = useCallback((text: string, durationMs = 1500) => {
    if (tempBannerTimerRef.current !== null) {
      clearTimeout(tempBannerTimerRef.current);
    }
    setTempBannerText(text);
    tempBannerTimerRef.current = setTimeout(() => {
      tempBannerTimerRef.current = null;
      setTempBannerText(null);
    }, durationMs);
  }, []);

  const handleDepthReady = useCallback(() => {
    setIsDepthReady(true);
  }, []);

  const handleDepthProbeReady = useCallback((probe: DepthCoverProbeFn | null) => {
    depthProbeRef.current = probe;
  }, []);

  const handleTracerSpawnerReady = useCallback(
    (spawner: SpawnTracerFn | null) => {
      tracerSpawnerRef.current = spawner;
    },
    []
  );

  const handleShooterSpeedChange = useCallback((speedMps: number) => {
    setCombat((prev) => {
      const next = updateShooterSpeed(prev, speedMps);
      combatRef.current = next;
      return next;
    });
  }, []);

  const handleDroneBridgeReady = useCallback(
    (bridge: DroneWavesBridge | null) => {
      droneBridgeRef.current = bridge;
    },
    []
  );

  const handleDroneHitOrKilled = useCallback(
    (destroyed: boolean, _waveCleared: boolean, _archetype: DroneArchetype) => {
      if (destroyed) {
        setDroneKills((k) => k + 1);
      }
    },
    []
  );

  const handleDroneMagDropShot = useCallback(() => {
    const result = grantMagazine(combatRef.current);
    if (result.granted) {
      combatRef.current = result.state;
      setCombat(result.state);
      triggerMagBanner();
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
    }
  }, [triggerMagBanner]);

  const handleDronePerkShot = useCallback(
    (perk: DronePerkSpec) => {
      const next = applyDronePerk(combatRef.current, perk.id);
      combatRef.current = next;
      setCombat(next);
      triggerTempBanner(`${perk.title}: ${perk.subtitle}`, 2100);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
    },
    [triggerTempBanner]
  );

  const handleIncomingDroneFire = useCallback(
    (damage: number, _archetype: DroneArchetype) => {
      if (
        isPausedRef.current ||
        isArmoryOpenRef.current ||
        matchSummary !== null
      ) {
        return;
      }
      const next = applyIncomingDamage(combatRef.current, damage);
      combatRef.current = next;
      setCombat(next);
      setDamagePulseId((id) => id + 1);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error
      ).catch(() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
          () => {}
        );
      });

      if (next.hp <= 0) {
        stopAutoFire();
        setIsPaused(false);
        setIsArmoryOpen(false);
        setMatchSummary({
          outcome: "DEFEAT",
          reason: "elimination",
          localStats: {
            kills: droneKills,
            deaths: 1,
            headshots: next.telemetry.headshots,
            shotsFired: next.telemetry.shotsFired,
            shotsHit: next.telemetry.shotsHit,
            accuracyPct: Math.round(getAccuracyRatio(next) * 100),
            totalDamage: next.telemetry.totalDamage,
            hpRemaining: 0,
          },
        });
      }
    },
    [droneKills, matchSummary, stopAutoFire]
  );

  // Smooth cooldown ring ticker for FLASH and SMOKE
  useEffect(() => {
    if (flashCooldownMsLeft <= 0 && smokeCooldownMsLeft <= 0) {
      return;
    }
    const interval = setInterval(() => {
      const nowMs = Date.now();
      const nextFlash = Math.max(0, flashReadyAtMsRef.current - nowMs);
      const nextSmoke = Math.max(0, smokeReadyAtMsRef.current - nowMs);
      setFlashCooldownMsLeft(nextFlash);
      setSmokeCooldownMsLeft(nextSmoke);
    }, 100);
    return () => clearInterval(interval);
  }, [flashCooldownMsLeft, smokeCooldownMsLeft]);

  // Smooth real-recoil recovery ticker (30 Hz)
  useEffect(() => {
    const hasRecoil =
      combat.recoil.offsetX !== 0 ||
      combat.recoil.offsetY !== 0 ||
      combat.recoil.bloom !== 0;

    if (!hasRecoil) {
      return;
    }

    let lastTickMs = Date.now();
    const interval = setInterval(() => {
      const nowMs = Date.now();
      const dtSec = Math.min(
        0.08,
        Math.max(0.001, (nowMs - lastTickMs) / 1000)
      );
      lastTickMs = nowMs;

      setCombat((prev) => {
        const nextRecoil = recoverRecoil(prev.recoil, prev.weapon, dtSec);
        if (nextRecoil === prev.recoil) {
          return prev;
        }
        const nextState = { ...prev, recoil: nextRecoil };
        combatRef.current = nextState;
        return nextState;
      });
    }, 33);

    return () => clearInterval(interval);
  }, [combat.recoil.offsetX, combat.recoil.offsetY, combat.recoil.bloom]);

  // Solo practice count-up timer
  useEffect(() => {
    if (isMultiplayer) {
      return;
    }
    const interval = setInterval(() => {
      if (!isPausedRef.current && !isArmoryOpenRef.current) {
        setMatchSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isMultiplayer]);

  // Reload completion ticker
  useEffect(() => {
    if (!combat.isReloading) {
      return;
    }
    const interval = setInterval(() => {
      const nowMs = Date.now();
      const result = tickCombatState(combatRef.current, nowMs);
      if (result.completed) {
        combatRef.current = result.state;
        setCombat(result.state);
        playReloadCompleteSound();
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }
    }, 60);
    return () => clearInterval(interval);
  }, [combat.isReloading]);

  // Multiplayer relay event wiring
  useEffect(() => {
    if (!isMultiplayer || !client) {
      return;
    }

    const unsubPing = client.subscribePing(setPingMs);
    const unsubMsg = client.subscribe((msg: InboundMessage) => {
      if (msg.type === "DAMAGE_TAKEN") {
        const next = syncAuthoritativeHp(
          combatRef.current,
          msg.hp,
          msg.maxHp,
          msg.shieldHp,
          msg.maxShieldHp
        );
        combatRef.current = next;
        setCombat(next);
        setDamagePulseId((id) => id + 1);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error
        ).catch(() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
            () => {}
          );
        });
        return;
      }

      if (msg.type === "HP_SYNC") {
        setMatchSeconds(msg.remainingSec);
        if (localPlayerId && msg.players[localPlayerId]) {
          const mine = msg.players[localPlayerId];
          const next = syncAuthoritativeHp(
            combatRef.current,
            mine.hp,
            mine.maxHp,
            mine.shieldHp,
            mine.maxShieldHp
          );
          combatRef.current = next;
          setCombat(next);
        }
        const opforEntry = Object.entries(msg.players).find(
          ([id]) => id !== localPlayerId
        );
        if (opforEntry) {
          setOpponentHp(opforEntry[1]);
        }
        return;
      }

      if (msg.type === "UTILITY_EFFECT") {
        if (
          msg.utilityType === "flashbang" &&
          msg.sourcePlayerId !== localPlayerId
        ) {
          setFlashPulseId((id) => id + 1);
          void Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Warning
          ).catch(() => {});
        } else if (msg.utilityType === "smoke") {
          activateSmokeCloud(msg.durationMs);
        } else if (
          msg.utilityType === "frag" &&
          msg.sourcePlayerId !== localPlayerId
        ) {
          const next = applyIncomingDamage(combatRef.current, 60);
          combatRef.current = next;
          setCombat(next);
          setDamagePulseId((id) => id + 1);
        }
        return;
      }

      if (msg.type === "MATCH_END") {
        stopAutoFire();
        setIsPaused(false);
        setIsArmoryOpen(false);
        const fallbackStats: PlayerMatchStats = {
          kills: 0,
          deaths: 0,
          headshots: combatRef.current.telemetry.headshots,
          shotsFired: combatRef.current.telemetry.shotsFired,
          shotsHit: combatRef.current.telemetry.shotsHit,
          accuracyPct: Math.round(getAccuracyRatio(combatRef.current) * 100),
          totalDamage: combatRef.current.telemetry.totalDamage,
          hpRemaining: combatRef.current.hp,
        };
        const localStats =
          (localPlayerId ? msg.stats[localPlayerId] : undefined) ??
          fallbackStats;

        let outcome: MatchSummary["outcome"] = "DRAW";
        if (msg.winnerId !== null) {
          outcome = msg.winnerId === localPlayerId ? "VICTORY" : "DEFEAT";
        }

        setMatchSummary({
          outcome,
          reason: msg.reason,
          localStats,
        });
        setRematchRequested(false);
        setRematchReadyCount(0);
        return;
      }

      if (msg.type === "REMATCH_STATUS") {
        setRematchReadyCount(msg.readyPlayerIds.length);
        setRematchTotalPlayers(msg.totalPlayers);
        return;
      }

      if (msg.type === "MATCH_START") {
        stopAutoFire();
        const prev = combatRef.current;
        const fresh = createCombatState(
          prev.primary.weaponId,
          msg.maxHp,
          prev.sidearm.weaponId,
          prev.shieldId
        );
        combatRef.current = fresh;
        setCombat(fresh);
        setMatchSeconds(msg.durationSec);
        const opforSnap = Object.entries(msg.players).find(
          ([id]) => id !== localPlayerId
        )?.[1];
        setOpponentHp(
          opforSnap ?? {
            hp: msg.maxHp,
            maxHp: msg.maxHp,
            shieldHp: 0,
            maxShieldHp: 0,
          }
        );
        setMatchSummary(null);
        setRematchRequested(false);
        setRematchReadyCount(0);
        setDamagePulseId(0);
        setFlashPulseId(0);
        setSmokeActive(false);
        flashReadyAtMsRef.current = 0;
        smokeReadyAtMsRef.current = 0;
        setFlashCooldownMsLeft(0);
        setSmokeCooldownMsLeft(0);
        setHitMarker(null);
        setDamagePopups([]);
        setFloorScanProgress(0);
        setShowMagBanner(false);
        setShowKeepTarget(false);
        setIsPaused(false);
      }
    });

    return () => {
      unsubPing();
      unsubMsg();
    };
  }, [activateSmokeCloud, client, isMultiplayer, localPlayerId, stopAutoFire]);

  const spawnDamagePopup = useCallback((popup: Omit<DamagePopup, "id">) => {
    const popupId = nextIdRef.current++;
    const fullPopup: DamagePopup = { ...popup, id: popupId };
    setDamagePopups((prev) => [...prev.slice(-7), fullPopup]);
    setTimeout(() => {
      setDamagePopups((prev) => prev.filter((p) => p.id !== popupId));
    }, POPUP_LIFETIME_MS);
  }, []);

  const commitConfirmedHit = useCallback(
    (
      zone: HitZone,
      damage: number,
      rangeBand: RangeBand,
      hitPointScreen: ScreenPoint,
      targetSlotId: string | null,
      nowMs: number,
      weaponId: WeaponId
    ) => {
      const updated = recordHitConfirmed(
        combatRef.current,
        zone,
        damage,
        rangeBand
      );
      combatRef.current = updated;
      setCombat(updated);

      if (isMultiplayer && client) {
        client.sendHitClaim({
          weaponId,
          damage,
          zone,
          rangeBand,
          timestamp: nowMs,
        });
      }

      const sameTargetInBurst =
        burstRef.current.slotId === targetSlotId &&
        nowMs - burstRef.current.lastHitAtMs <= BURST_WINDOW_MS;

      const burstTotal = sameTargetInBurst
        ? burstRef.current.total + damage
        : damage;

      burstRef.current = {
        slotId: targetSlotId,
        total: burstTotal,
        lastHitAtMs: nowMs,
      };

      const markerId = nextIdRef.current++;
      setHitMarker({ id: markerId, zone });
      spawnDamagePopup({
        x: hitPointScreen.x,
        y: hitPointScreen.y,
        damage,
        burstTotal,
        zone,
        rangeBand,
      });

      if (zone === "HEADSHOT") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
          () => {}
        );
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {}
        );
      }
    },
    [client, isMultiplayer, spawnDamagePopup]
  );

  const fireSingleRound = useCallback(
    (ignoreCooldown: boolean): boolean => {
      if (
        isPausedRef.current ||
        isArmoryOpenRef.current ||
        matchSummary !== null
      ) {
        return false;
      }

      const nowMs = Date.now();
      const ticked = tickCombatState(combatRef.current, nowMs);
      const attempt = tryFireWeapon(ticked.state, nowMs, { ignoreCooldown });

      if (!attempt.fired) {
        if (attempt.reason === "empty") {
          playSlideLockSound();
          if (attempt.state.reserveAmmo > 0) {
            const reloading = startReload(attempt.state, nowMs);
            combatRef.current = reloading;
            setCombat(reloading);
            playReloadStartSound(reloading.weapon.id);
            stopAutoFire();
          }
        }
        return false;
      }

      const nextState = attempt.state;
      combatRef.current = nextState;
      setCombat(nextState);
      setFireSequence((seq) => seq + 1);
      playFireSound(nextState.weapon.id);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {}
      );

      if (isMultiplayer && client) {
        client.sendShotFired();
      }

      const vpW = viewportRef.current.width;
      const vpH = viewportRef.current.height;
      const recoiledReticle = {
        x: vpW * 0.5 + nextState.recoil.offsetX,
        y: vpH * 0.5 - nextState.recoil.offsetY,
      };
      const shotPoint: ScreenPoint = {
        x: recoiledReticle.x + attempt.spreadOffset.x,
        y: recoiledReticle.y - attempt.spreadOffset.y,
      };

      // Mode 1: 6DoF AR Drone Waves Raycast
      if (isDroneWaves) {
        const outcome = droneBridgeRef.current?.shootAtReticle(
          shotPoint.x,
          shotPoint.y,
          vpW,
          vpH,
          nextState.weapon,
          nextState.eyeCritMultiplier
        );
        tracerSpawnerRef.current?.(
          shotPoint.x,
          shotPoint.y,
          nextState.weapon.muzzleColor,
          nextState.isAiming,
          outcome && outcome.kind !== "miss" ? 4 : 8
        );
        if (outcome && outcome.kind === "drone") {
          commitConfirmedHit(
            outcome.zone,
            outcome.damage,
            outcome.rangeBand,
            outcome.hitPointScreen,
            outcome.droneId,
            nowMs,
            nextState.weapon.id
          );
        } else if (
          outcome &&
          (outcome.kind === "mag_drop" || outcome.kind === "upgrade_core")
        ) {
          const markerId = nextIdRef.current++;
          setHitMarker({ id: markerId, zone: "BODY" });
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        }
        return true;
      }

      // Mode 2: Any-Posture + Sprint-Lead Ballistics + Optional Depth Cover Blocking
      const hitResult = evaluateHitCheck(
        shotPoint,
        trackedPeopleRef.current,
        nextState.weapon,
        vpH,
        {
          viewportWidth: vpW,
          targetDepthMeters: lastDepthMetersBySlotRef.current,
        }
      );

      tracerSpawnerRef.current?.(
        shotPoint.x,
        shotPoint.y,
        nextState.weapon.muzzleColor,
        nextState.isAiming,
        hitResult.distanceMeters ?? 8
      );

      if (
        hitResult.hit &&
        hitResult.zone &&
        hitResult.hitPointScreen &&
        hitResult.targetBox
      ) {
        const hitZone = hitResult.zone;
        const hitDamage = hitResult.damage;
        const hitRangeBand = hitResult.rangeBand ?? "mid";
        const hitScreen = hitResult.hitPointScreen;
        const hitSlotId = hitResult.targetSlotId;
        const targetBox = hitResult.targetBox;
        const firedWeaponId = nextState.weapon.id;

        const probeFn = depthProbeRef.current;
        if (tierSettingsRef.current.enableDepthCoverCheck && probeFn) {
          void probeFn(shotPoint.x, shotPoint.y, targetBox)
            .then((depthSample) => {
              if (depthSample && showDebugBoxesRef.current) {
                setDebugDepthReadout({
                  crosshairDepthMeters: depthSample.crosshairDepthMeters,
                  targetMedianDepthMeters: depthSample.targetMedianDepthMeters,
                  blocked: depthSample.blocked,
                });
              }

              if (depthSample?.blocked) {
                triggerTempBanner("BLOCKED BY COVER", 900);
                spawnDamagePopup({
                  x: hitScreen.x,
                  y: hitScreen.y,
                  damage: 0,
                  burstTotal: 0,
                  zone: hitZone,
                  rangeBand: hitRangeBand,
                  blockedByCover: true,
                });
                void Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Warning
                ).catch(() => {});
                return;
              }

              let finalRangeBand = hitRangeBand;
              let finalDamage = hitDamage;
              if (
                depthSample?.targetMedianDepthMeters !== null &&
                depthSample?.targetMedianDepthMeters !== undefined
              ) {
                if (hitSlotId) {
                  lastDepthMetersBySlotRef.current.set(
                    hitSlotId,
                    depthSample.targetMedianDepthMeters
                  );
                }
                finalRangeBand = classifyRangeBandFromMeters(
                  depthSample.targetMedianDepthMeters
                );
                finalDamage = evaluateZoneDamage(
                  WEAPONS[firedWeaponId],
                  hitZone,
                  finalRangeBand
                );
              }

              commitConfirmedHit(
                hitZone,
                finalDamage,
                finalRangeBand,
                hitScreen,
                hitSlotId,
                nowMs,
                firedWeaponId
              );
            })
            .catch(() => {
              commitConfirmedHit(
                hitZone,
                hitDamage,
                hitRangeBand,
                hitScreen,
                hitSlotId,
                nowMs,
                firedWeaponId
              );
            });
        } else {
          commitConfirmedHit(
            hitZone,
            hitDamage,
            hitRangeBand,
            hitScreen,
            hitSlotId,
            nowMs,
            firedWeaponId
          );
        }
      } else if (hitResult.whiffedBehindSprint && showDebugBoxesRef.current) {
        spawnDamagePopup({
          x: shotPoint.x,
          y: shotPoint.y,
          damage: 0,
          burstTotal: 0,
          zone: "BODY",
          rangeBand: null,
          whiffDebug: true,
        });
      } else if (trackedPeopleRef.current.length === 0) {
        triggerKeepTargetPrompt();
      }

      return true;
    },
    [
      client,
      commitConfirmedHit,
      isDroneWaves,
      isMultiplayer,
      matchSummary,
      spawnDamagePopup,
      stopAutoFire,
      triggerKeepTargetPrompt,
      triggerTempBanner,
    ]
  );

  const handleFirePressIn = useCallback(() => {
    stopAutoFire();
    const state = combatRef.current;
    const weapon = state.weapon;
    const firedFirst = fireSingleRound(false);
    if (!firedFirst) {
      return;
    }

    if (weapon.fireMode === "burst") {
      const count = weapon.burstCount ?? 3;
      const burstDelay = Math.max(
        40,
        Math.round(BURST_ROUND_INTERVAL_MS / Math.max(1, state.rpmMultiplier))
      );
      for (let i = 1; i < count; i += 1) {
        const timer = setTimeout(() => {
          fireSingleRound(true);
        }, i * burstDelay);
        burstTimersRef.current.push(timer);
      }
      return;
    }

    if (weapon.fireMode === "auto") {
      const intervalMs = Math.max(
        40,
        Math.round(getFireIntervalMs(weapon) / Math.max(1, state.rpmMultiplier))
      );
      autoFireTimerRef.current = setInterval(() => {
        fireSingleRound(false);
      }, intervalMs);
    }
  }, [fireSingleRound, stopAutoFire]);

  const handleFirePressOut = useCallback(() => {
    if (autoFireTimerRef.current !== null) {
      clearInterval(autoFireTimerRef.current);
      autoFireTimerRef.current = null;
    }
  }, []);

  const handleToggleAim = useCallback(() => {
    setCombat((prev) => {
      const next = toggleAiming(prev);
      combatRef.current = next;
      return next;
    });
  }, []);

  const handleUseFlash = useCallback(() => {
    const nowMs = Date.now();
    if (nowMs < flashReadyAtMsRef.current) {
      return;
    }
    flashReadyAtMsRef.current = nowMs + FLASH_COOLDOWN_MS;
    setFlashCooldownMsLeft(FLASH_COOLDOWN_MS);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => {}
    );

    if (isMultiplayer && client) {
      client.sendUseUtility("flashbang");
    } else {
      setFlashPulseId((id) => id + 1);
    }
  }, [client, isMultiplayer]);

  const handleUseSmoke = useCallback(() => {
    const nowMs = Date.now();
    if (nowMs < smokeReadyAtMsRef.current) {
      return;
    }
    smokeReadyAtMsRef.current = nowMs + SMOKE_COOLDOWN_MS;
    setSmokeCooldownMsLeft(SMOKE_COOLDOWN_MS);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => {}
    );

    if (isMultiplayer && client) {
      client.sendUseUtility("smoke");
    } else {
      activateSmokeCloud(SMOKE_DURATION_MS);
    }
  }, [activateSmokeCloud, client, isMultiplayer]);

  const handleReloadPress = useCallback(() => {
    stopAutoFire();
    const nowMs = Date.now();
    setCombat((prev) => {
      const next = startReload(prev, nowMs);
      if (next.isReloading && !prev.isReloading) {
        playReloadStartSound(next.weapon.id);
      }
      combatRef.current = next;
      return next;
    });
  }, [stopAutoFire]);

  const handleSwitchSlot = useCallback(
    (slot: LoadoutSlot) => {
      stopAutoFire();
      setCombat((prev) => {
        const next = switchLoadoutSlot(prev, slot);
        if (next.activeSlot !== prev.activeSlot) {
          playEquipSound(next.weapon.id);
        }
        combatRef.current = next;
        return next;
      });
      void Haptics.selectionAsync().catch(() => {});
    },
    [stopAutoFire]
  );

  const handleEquipWeapon = useCallback(
    (weaponId: WeaponId) => {
      stopAutoFire();
      setCombat((prev) => {
        const next = equipWeapon(prev, weaponId);
        combatRef.current = next;
        return next;
      });
      playEquipSound(weaponId);
      void Haptics.selectionAsync().catch(() => {});
    },
    [stopAutoFire]
  );

  const handleEquipShield = useCallback(
    (shieldId: ShieldId | null) => {
      setCombat((prev) => {
        const next = equipShield(prev, shieldId);
        combatRef.current = next;
        return next;
      });
      if (isMultiplayer && client) {
        client.setShield(shieldId ? SHIELDS[shieldId].shieldHp : 0);
      }
      void Haptics.selectionAsync().catch(() => {});
    },
    [client, isMultiplayer]
  );

  const handleDetection = useCallback((event: ViroDetectionEvent) => {
    const { width: vpW, height: vpH } = viewportRef.current;
    const tracked = trackerRef.current.update(
      event.detections,
      Date.now(),
      vpW,
      vpH
    );
    trackedPeopleRef.current = tracked;
    if (showDebugBoxesRef.current) {
      setTrackedPeople(tracked);
    }
  }, []);

  const handleFloorScanProgress = useCallback(
    (_scanning: boolean, progress: number) => {
      setFloorScanProgress(progress);
    },
    []
  );

  const handleFloorScanComplete = useCallback(() => {
    const result = grantMagazine(combatRef.current);
    if (result.granted) {
      combatRef.current = result.state;
      setCombat(result.state);
      triggerMagBanner();
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
    }
  }, [triggerMagBanner]);

  const handleTogglePause = useCallback(() => {
    stopAutoFire();
    setIsPaused((prev) => !prev);
  }, [stopAutoFire]);

  const handleOpenArmory = useCallback(() => {
    stopAutoFire();
    setIsArmoryOpen(true);
  }, [stopAutoFire]);

  const handleDeployFromArmory = useCallback(() => {
    setIsArmoryOpen(false);
  }, []);

  const handleToggleDebugBoxes = useCallback(() => {
    setShowDebugBoxes((prev) => {
      const next = !prev;
      showDebugBoxesRef.current = next;
      if (next) {
        setTrackedPeople([...trackedPeopleRef.current]);
      } else {
        setTrackedPeople([]);
      }
      return next;
    });
  }, []);

  const handleResetMatch = useCallback(() => {
    if (isMultiplayer) {
      return;
    }
    stopAutoFire();
    trackerRef.current.reset();
    trackedPeopleRef.current = [];
    setTrackedPeople([]);
    const prev = combatRef.current;
    const fresh = createCombatState(
      prev.primary.weaponId,
      initialMaxHp,
      prev.sidearm.weaponId,
      prev.shieldId
    );
    combatRef.current = fresh;
    setCombat(fresh);
    setMatchSeconds(0);
    setMatchSummary(null);
    setDroneKills(0);
    setDroneResetSeq((seq) => seq + 1);
    setOffScreenIndicators([]);
    setDebugDepthReadout(null);
    setSmokeActive(false);
    flashReadyAtMsRef.current = 0;
    smokeReadyAtMsRef.current = 0;
    setFlashCooldownMsLeft(0);
    setSmokeCooldownMsLeft(0);
    setHitMarker(null);
    setDamagePopups([]);
    setFloorScanProgress(0);
    setShowMagBanner(false);
    setShowKeepTarget(false);
    setTempBannerText(null);
    setIsPaused(false);
  }, [initialMaxHp, isMultiplayer, stopAutoFire]);

  const handleRematch = useCallback(() => {
    if (isDroneWaves) {
      handleResetMatch();
      return;
    }
    if (!isMultiplayer || !client) {
      return;
    }
    setRematchRequested(true);
    client.requestRematch();
  }, [client, handleResetMatch, isDroneWaves, isMultiplayer]);

  const handleExit = useCallback(() => {
    stopAutoFire();
    setIsPaused(false);
    setIsArmoryOpen(false);
    onExitToLobby();
  }, [onExitToLobby, stopAutoFire]);

  const canScavengeAmmo = isAmmoLowOrEmpty(combat);
  const isEmpty = combat.magAmmo === 0;
  const showReloadAlert =
    !combat.isReloading &&
    (isEmpty ||
      combat.magAmmo <= Math.max(1, Math.ceil(combat.weapon.magSize * 0.25)));

  const viroAppProps = useMemo<CombatSceneAppProps>(
    () => ({
      weaponId: combat.weapon.id,
      isAiming: combat.isAiming,
      isReloading: combat.isReloading,
      isEmpty,
      fireSequence,
      adsZoomOffset: combat.weapon.adsZoomOffset,
      canScavengeAmmo,
      smokeActive,
      smokeTriggerId,
      isDroneWaves,
      paused: isPaused || isArmoryOpen || matchSummary !== null,
      droneResetSeq,
      viewportWidth: width,
      viewportHeight: height,
      onDepthReady: handleDepthReady,
      onDepthProbeReady: handleDepthProbeReady,
      onTracerSpawnerReady: handleTracerSpawnerReady,
      onShooterSpeedChange: handleShooterSpeedChange,
      onDroneBridgeReady: handleDroneBridgeReady,
      onDroneWaveStateChange: setDroneWaveHud,
      onDroneHitOrKilled: handleDroneHitOrKilled,
      onDroneMagDropShot: handleDroneMagDropShot,
      onDronePerkShot: handleDronePerkShot,
      onIncomingDroneFire: handleIncomingDroneFire,
      onOffScreenDroneIndicators: setOffScreenIndicators,
      onFloorScanProgress: handleFloorScanProgress,
      onFloorScanComplete: handleFloorScanComplete,
    }),
    [
      combat.weapon.id,
      combat.isAiming,
      combat.isReloading,
      isEmpty,
      fireSequence,
      combat.weapon.adsZoomOffset,
      canScavengeAmmo,
      smokeActive,
      smokeTriggerId,
      isDroneWaves,
      isPaused,
      isArmoryOpen,
      matchSummary,
      droneResetSeq,
      width,
      height,
      handleDepthReady,
      handleDepthProbeReady,
      handleTracerSpawnerReady,
      handleShooterSpeedChange,
      handleDroneBridgeReady,
      handleDroneHitOrKilled,
      handleDroneMagDropShot,
      handleDronePerkShot,
      handleIncomingDroneFire,
      handleFloorScanProgress,
      handleFloorScanComplete,
    ]
  );

  let statusBadge: TacticalStatusBadge = null;
  if (combat.isReloading) {
    statusBadge = "RELOADING";
  } else if (tempBannerText !== null) {
    statusBadge = tempBannerText;
  } else if (showMagBanner) {
    statusBadge = "+1 MAGAZINE";
  } else if (isDroneWaves && droneWaveHud?.phase === "upgrade_pick") {
    statusBadge = "SHOOT AN UPGRADE CORE";
  } else if (canScavengeAmmo) {
    statusBadge = "SCAN FLOOR FOR AMMO";
  } else if (showKeepTarget && !isDroneWaves) {
    statusBadge = "KEEP TARGET IN VIEW";
  }

  const recoiledX = width * 0.5 + combat.recoil.offsetX;
  const recoiledY = height * 0.5 - combat.recoil.offsetY;
  const showScope = combat.isAiming && !combat.isReloading;
  const hideBaseCrosshair =
    showScope && isFullScreenScope(combat.weapon.scopeType);

  return (
    <View style={styles.container}>
      <ViroARSceneNavigator
        initialScene={{ scene: CombatARScene }}
        viroAppProps={viroAppProps}
        style={styles.arNavigator}
        hdrEnabled
        pbrEnabled
        depthEnabled={tierSettings.depthEnabled}
        occlusionMode={tierSettings.occlusionMode}
        worldMeshEnabled={tierSettings.worldMeshEnabled}
      />

      {/* Zero-size sibling detector sharing AR session (disabled in Drone Waves to max FPS) */}
      {!isDroneWaves && (
        <ViroObjectDetector
          style={styles.hiddenDetector}
          model="yolo26n"
          mode="prompt-free"
          confidenceThreshold={0.45}
          maxFPS={tierSettings.detectorMaxFps}
          projectToWorld={false}
          onDetection={handleDetection}
        />
      )}

      <DamageVignette
        hp={combat.hp}
        maxHp={combat.maxHp}
        damagePulseId={damagePulseId}
      />

      <FlashbangOverlay flashPulseId={flashPulseId} />

      <ScopeOverlay
        visible={showScope}
        scopeType={combat.weapon.scopeType}
        viewportWidth={width}
        viewportHeight={height}
        reticleX={recoiledX}
        reticleY={recoiledY}
      />

      <CrosshairOverlay
        viewportWidth={width}
        viewportHeight={height}
        isAiming={combat.isAiming}
        recoil={combat.recoil}
        movementBloom={combat.movementBloom}
        shooterSpeedMps={combat.shooterSpeedMps}
        hitConeRadius={combat.weapon.hitConeRadius}
        crosshairId={crosshairId}
        crosshairColor={crosshairColor}
        hideBaseCrosshair={hideBaseCrosshair}
        showReloadAlert={showReloadAlert}
        hitMarker={hitMarker}
        damagePopups={damagePopups}
        showDebugBoxes={showDebugBoxes}
        trackedPeople={trackedPeople}
        debugDepthReadout={debugDepthReadout}
        offScreenIndicators={isDroneWaves ? offScreenIndicators : []}
      />

      <TacticalHud
        combat={combat}
        matchSeconds={matchSeconds}
        isMultiplayer={isMultiplayer}
        isDroneWaves={isDroneWaves}
        droneWaveHud={droneWaveHud}
        pingMs={pingMs}
        opponentHp={opponentHp}
        statusBadge={statusBadge}
        floorScanProgress={floorScanProgress}
        flashCooldownRatio={flashCooldownMsLeft / FLASH_COOLDOWN_MS}
        flashCooldownSec={Math.ceil(flashCooldownMsLeft / 1000)}
        smokeCooldownRatio={smokeCooldownMsLeft / SMOKE_COOLDOWN_MS}
        smokeCooldownSec={Math.ceil(smokeCooldownMsLeft / 1000)}
        isPaused={isPaused}
        showDebugBoxes={showDebugBoxes}
        precisionTier={precisionTier}
        resolvedTierLabel={tierSettings.label}
        isDepthReady={isDepthReady}
        crosshairId={crosshairId}
        crosshairColor={crosshairColor}
        onSelectCrosshairId={setCrosshairId}
        onSelectCrosshairColor={setCrosshairColor}
        onSelectPrecisionTier={setPrecisionTier}
        onTogglePause={handleTogglePause}
        onOpenArmory={handleOpenArmory}
        onSwitchSlot={handleSwitchSlot}
        onToggleAim={handleToggleAim}
        onUseFlash={handleUseFlash}
        onUseSmoke={handleUseSmoke}
        onFirePressIn={handleFirePressIn}
        onFirePressOut={handleFirePressOut}
        onReloadPress={handleReloadPress}
        onToggleDebugBoxes={handleToggleDebugBoxes}
        onResetMatch={handleResetMatch}
        onExitToLobby={handleExit}
      />

      <ArmoryMenu
        visible={isArmoryOpen}
        primaryWeaponId={combat.primary.weaponId}
        sidearmWeaponId={combat.sidearm.weaponId}
        equippedShieldId={combat.shieldId}
        onEquipWeapon={handleEquipWeapon}
        onEquipShield={handleEquipShield}
        onDeploy={handleDeployFromArmory}
      />

      <MatchSummaryModal
        summary={matchSummary}
        rematchRequested={rematchRequested}
        rematchReadyCount={rematchReadyCount}
        totalPlayers={rematchTotalPlayers}
        onRematch={handleRematch}
        onExitToLobby={handleExit}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050505",
  },
  arNavigator: {
    flex: 1,
  },
  hiddenDetector: {
    position: "absolute",
    width: 0,
    height: 0,
  },
});
