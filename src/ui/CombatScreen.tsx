import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import * as Haptics from "expo-haptics";
import {
  ViroARSceneNavigator,
  ViroObjectDetector,
} from "@reactvision/react-viro";
import type { ViroDetectionEvent } from "@reactvision/react-viro";
import CombatARScene, { CombatSceneAppProps } from "../ar-scene/CombatARScene";
import {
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
} from "../game-core/combatEngine";
import {
  DEFAULT_PRIMARY_WEAPON_ID,
  getFireIntervalMs,
  isFullScreenScope,
  ShieldId,
  WeaponId,
} from "../game-core/weapons";
import type {
  InboundMessage,
  MultiplayerTransport,
  PlayerHpSnapshot,
  PlayerMatchStats,
} from "../net/MultiplayerClient";
import { evaluateHitCheck } from "../vision/hitCheck";
import { PersonTracker, TrackedPerson } from "../vision/PersonTracker";
import { ArmoryMenu } from "./ArmoryMenu";
import {
  CrosshairOverlay,
  DamagePopup,
  HitMarkerState,
} from "./CrosshairOverlay";
import { DamageVignette } from "./DamageVignette";
import { PostMatchOverlay, PostMatchSummary } from "./PostMatchOverlay";
import { ScopeOverlay } from "./ScopeOverlay";
import { TacticalHud, TacticalStatusBadge } from "./TacticalHud";

const BURST_WINDOW_MS = 1100;
const BURST_ROUND_INTERVAL_MS = 70;
const POPUP_LIFETIME_MS = 680;
const MAG_BANNER_DURATION_MS = 1600;
const TARGET_PROMPT_DURATION_MS = 1400;

export type CombatMode = "solo" | "multiplayer";

export interface CombatScreenProps {
  readonly mode: CombatMode;
  readonly client?: MultiplayerTransport;
  readonly localPlayerId?: string | null;
  readonly initialMaxHp?: number;
  readonly initialDurationSec?: number;
  readonly onExitToLobby: () => void;
}

export const CombatScreen: React.FC<CombatScreenProps> = ({
  mode,
  client,
  localPlayerId = null,
  initialMaxHp = DEFAULT_MAX_HP,
  initialDurationSec = 180,
  onExitToLobby,
}) => {
  const { width, height } = useWindowDimensions();
  const isMultiplayer = mode === "multiplayer";

  const [combat, setCombat] = useState<CombatState>(() =>
    createCombatState(DEFAULT_PRIMARY_WEAPON_ID, initialMaxHp)
  );
  const combatRef = useRef<CombatState>(combat);

  const [fireSequence, setFireSequence] = useState(0);
  const [matchSeconds, setMatchSeconds] = useState(
    isMultiplayer ? initialDurationSec : 0
  );
  const [opponentHp, setOpponentHp] = useState<PlayerHpSnapshot | null>(
    isMultiplayer ? { hp: initialMaxHp, maxHp: initialMaxHp } : null
  );
  const [damagePulseId, setDamagePulseId] = useState(0);

  const [postMatch, setPostMatch] = useState<PostMatchSummary | null>(null);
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

  useEffect(
    () => () => {
      stopAutoFire();
      if (magTimerRef.current !== null) {
        clearTimeout(magTimerRef.current);
      }
      if (keepTargetTimerRef.current !== null) {
        clearTimeout(keepTargetTimerRef.current);
      }
    },
    [stopAutoFire]
  );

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
      const dtSec = Math.min(0.08, Math.max(0.001, (nowMs - lastTickMs) / 1000));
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

    const unsubscribe = client.subscribe((msg: InboundMessage) => {
      if (msg.type === "DAMAGE_TAKEN") {
        const current = combatRef.current;
        const next =
          current.shieldHp > 0
            ? applyIncomingDamage(current, msg.damage)
            : syncAuthoritativeHp(current, msg.hp, msg.maxHp);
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
            mine.maxHp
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

      if (msg.type === "MATCH_END") {
        stopAutoFire();
        setIsPaused(false);
        setIsArmoryOpen(false);
        const fallbackStats: PlayerMatchStats = {
          kills: 0,
          deaths: 0,
          shotsFired: combatRef.current.telemetry.shotsFired,
          shotsHit: combatRef.current.telemetry.shotsHit,
          accuracyPct: Math.round(getAccuracyRatio(combatRef.current) * 100),
          totalDamage: combatRef.current.telemetry.totalDamage,
          hpRemaining: combatRef.current.hp,
        };
        const localStats =
          (localPlayerId ? msg.stats[localPlayerId] : undefined) ??
          fallbackStats;

        let outcome: PostMatchSummary["outcome"] = "DRAW";
        if (msg.winnerId !== null) {
          outcome = msg.winnerId === localPlayerId ? "VICTORY" : "DEFEAT";
        }

        setPostMatch({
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
        setOpponentHp({ hp: msg.maxHp, maxHp: msg.maxHp });
        setPostMatch(null);
        setRematchRequested(false);
        setRematchReadyCount(0);
        setDamagePulseId(0);
        setHitMarker(null);
        setDamagePopups([]);
        setFloorScanProgress(0);
        setShowMagBanner(false);
        setShowKeepTarget(false);
        setIsPaused(false);
      }
    });

    return unsubscribe;
  }, [client, isMultiplayer, localPlayerId, stopAutoFire]);

  const fireSingleRound = useCallback(
    (ignoreCooldown: boolean): boolean => {
      if (isPausedRef.current || isArmoryOpenRef.current || postMatch !== null) {
        return false;
      }

      const nowMs = Date.now();
      const ticked = tickCombatState(combatRef.current, nowMs);
      const attempt = tryFireWeapon(ticked.state, nowMs, { ignoreCooldown });

      if (!attempt.fired) {
        if (attempt.reason === "empty" && attempt.state.reserveAmmo > 0) {
          const reloading = startReload(attempt.state, nowMs);
          combatRef.current = reloading;
          setCombat(reloading);
          stopAutoFire();
        }
        return false;
      }

      let nextState = attempt.state;
      setFireSequence((seq) => seq + 1);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {}
      );

      if (isMultiplayer && client) {
        client.sendShotFired();
      }

      const recoiledReticle = {
        x: viewportRef.current.width * 0.5 + nextState.recoil.offsetX,
        y: viewportRef.current.height * 0.5 - nextState.recoil.offsetY,
      };

      const hitResult = evaluateHitCheck(
        recoiledReticle,
        trackedPeopleRef.current,
        nextState.weapon,
        viewportRef.current.height
      );

      if (hitResult.hit && hitResult.zone && hitResult.hitPointScreen) {
        nextState = recordHitConfirmed(
          nextState,
          hitResult.zone,
          hitResult.damage,
          hitResult.rangeBand ?? "mid"
        );

        if (isMultiplayer && client) {
          client.sendHitClaim({
            damage: hitResult.damage,
            zone: hitResult.zone,
            timestamp: nowMs,
          });
        }

        const sameTargetInBurst =
          burstRef.current.slotId === hitResult.targetSlotId &&
          nowMs - burstRef.current.lastHitAtMs <= BURST_WINDOW_MS;

        const burstTotal = sameTargetInBurst
          ? burstRef.current.total + hitResult.damage
          : hitResult.damage;

        burstRef.current = {
          slotId: hitResult.targetSlotId,
          total: burstTotal,
          lastHitAtMs: nowMs,
        };

        const markerId = nextIdRef.current++;
        setHitMarker({ id: markerId, zone: hitResult.zone });

        const popupId = nextIdRef.current++;
        const newPopup: DamagePopup = {
          id: popupId,
          x: hitResult.hitPointScreen.x,
          y: hitResult.hitPointScreen.y,
          damage: hitResult.damage,
          burstTotal,
          zone: hitResult.zone,
          rangeBand: hitResult.rangeBand,
        };

        setDamagePopups((prev) => [...prev.slice(-7), newPopup]);
        setTimeout(() => {
          setDamagePopups((prev) => prev.filter((p) => p.id !== popupId));
        }, POPUP_LIFETIME_MS);

        if (hitResult.zone === "HEADSHOT") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
            () => {}
          );
        } else {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        }
      } else if (trackedPeopleRef.current.length === 0) {
        triggerKeepTargetPrompt();
      }

      combatRef.current = nextState;
      setCombat(nextState);
      return true;
    },
    [
      client,
      isMultiplayer,
      postMatch,
      stopAutoFire,
      triggerKeepTargetPrompt,
    ]
  );

  const handleFirePressIn = useCallback(() => {
    stopAutoFire();
    const weapon = combatRef.current.weapon;
    const firedFirst = fireSingleRound(false);
    if (!firedFirst) {
      return;
    }

    if (weapon.fireMode === "burst") {
      const count = weapon.burstCount ?? 3;
      for (let i = 1; i < count; i += 1) {
        const timer = setTimeout(() => {
          fireSingleRound(true);
        }, i * BURST_ROUND_INTERVAL_MS);
        burstTimersRef.current.push(timer);
      }
      return;
    }

    if (weapon.fireMode === "auto") {
      const intervalMs = getFireIntervalMs(weapon);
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

  const handleReloadPress = useCallback(() => {
    stopAutoFire();
    const nowMs = Date.now();
    setCombat((prev) => {
      const next = startReload(prev, nowMs);
      combatRef.current = next;
      return next;
    });
  }, [stopAutoFire]);

  const handleSwitchSlot = useCallback(
    (slot: LoadoutSlot) => {
      stopAutoFire();
      setCombat((prev) => {
        const next = switchLoadoutSlot(prev, slot);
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
      void Haptics.selectionAsync().catch(() => {});
    },
    [stopAutoFire]
  );

  const handleEquipShield = useCallback((shieldId: ShieldId | null) => {
    setCombat((prev) => {
      const next = equipShield(prev, shieldId);
      combatRef.current = next;
      return next;
    });
    void Haptics.selectionAsync().catch(() => {});
  }, []);

  const handleDetection = useCallback((event: ViroDetectionEvent) => {
    const tracked = trackerRef.current.update(event.detections, Date.now());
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
    setHitMarker(null);
    setDamagePopups([]);
    setFloorScanProgress(0);
    setShowMagBanner(false);
    setShowKeepTarget(false);
    setIsPaused(false);
  }, [initialMaxHp, isMultiplayer, stopAutoFire]);

  const handleRematch = useCallback(() => {
    if (!isMultiplayer || !client) {
      return;
    }
    setRematchRequested(true);
    client.requestRematch();
  }, [client, isMultiplayer]);

  const handleExit = useCallback(() => {
    stopAutoFire();
    setIsPaused(false);
    setIsArmoryOpen(false);
    onExitToLobby();
  }, [onExitToLobby, stopAutoFire]);

  const canScavengeAmmo = isAmmoLowOrEmpty(combat);

  const viroAppProps = useMemo<CombatSceneAppProps>(
    () => ({
      weaponId: combat.weapon.id,
      isAiming: combat.isAiming,
      isReloading: combat.isReloading,
      fireSequence,
      adsZoomOffset: combat.weapon.adsZoomOffset,
      canScavengeAmmo,
      onFloorScanProgress: handleFloorScanProgress,
      onFloorScanComplete: handleFloorScanComplete,
    }),
    [
      combat.weapon.id,
      combat.isAiming,
      combat.isReloading,
      combat.weapon.adsZoomOffset,
      fireSequence,
      canScavengeAmmo,
      handleFloorScanProgress,
      handleFloorScanComplete,
    ]
  );

  let statusBadge: TacticalStatusBadge = null;
  if (combat.isReloading) {
    statusBadge = "RELOADING";
  } else if (showMagBanner) {
    statusBadge = "+1 MAGAZINE";
  } else if (canScavengeAmmo) {
    statusBadge = "SCAN FLOOR FOR AMMO";
  } else if (showKeepTarget) {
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
      />

      {/* Zero-size sibling detector sharing the ViroARSceneNavigator AR session */}
      <ViroObjectDetector
        style={styles.hiddenDetector}
        model="yolo26n"
        mode="prompt-free"
        confidenceThreshold={0.45}
        maxFPS={15}
        projectToWorld={false}
        onDetection={handleDetection}
      />

      <DamageVignette
        hp={combat.hp}
        maxHp={combat.maxHp}
        damagePulseId={damagePulseId}
      />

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
        hitConeRadius={combat.weapon.hitConeRadius}
        hideBaseCrosshair={hideBaseCrosshair}
        hitMarker={hitMarker}
        damagePopups={damagePopups}
        showDebugBoxes={showDebugBoxes}
        trackedPeople={trackedPeople}
      />

      <TacticalHud
        combat={combat}
        matchSeconds={matchSeconds}
        isMultiplayer={isMultiplayer}
        opponentHp={opponentHp}
        statusBadge={statusBadge}
        floorScanProgress={floorScanProgress}
        isPaused={isPaused}
        showDebugBoxes={showDebugBoxes}
        onTogglePause={handleTogglePause}
        onOpenArmory={handleOpenArmory}
        onSwitchSlot={handleSwitchSlot}
        onToggleAim={handleToggleAim}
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

      <PostMatchOverlay
        summary={postMatch}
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
