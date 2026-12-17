import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import type { DroneWaveHudState } from "../ar-scene/DroneEntities";
import {
  CombatState,
  getAccuracyRatio,
  LoadoutSlot,
} from "../game-core/combatEngine";
import { WEAPONS } from "../game-core/weapons";
import type { PrecisionTier } from "../settings/deviceTier";
import type { CrosshairId } from "./crosshairs";
import { CrosshairSelector } from "./crosshairs/CrosshairSelector";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";
import { WeaponIcon } from "./WeaponIcons";

export type TacticalStatusBadge =
  | "RELOADING"
  | "+1 MAGAZINE"
  | "SCAN FLOOR FOR AMMO"
  | "KEEP TARGET IN VIEW"
  | "SHOOT AN UPGRADE CORE"
  | (string & {})
  | null;

const PRECISION_TIER_OPTIONS: readonly {
  readonly id: PrecisionTier;
  readonly label: string;
}[] = [
  { id: "auto", label: "AUTO" },
  { id: "ultra", label: "ULTRA" },
  { id: "balanced", label: "BALANCED" },
  { id: "lite", label: "LITE" },
];

interface TacticalHudProps {
  readonly combat: CombatState;
  readonly matchSeconds: number;
  readonly isMultiplayer: boolean;
  readonly isDroneWaves: boolean;
  readonly droneWaveHud: DroneWaveHudState | null;
  readonly pingMs: number | null;
  readonly opponentHp: { hp: number; maxHp: number; shieldHp?: number } | null;
  readonly statusBadge: TacticalStatusBadge;
  readonly floorScanProgress: number;
  readonly flashCooldownRatio: number;
  readonly flashCooldownSec: number;
  readonly smokeCooldownRatio: number;
  readonly smokeCooldownSec: number;
  readonly isPaused: boolean;
  readonly showDebugBoxes: boolean;
  readonly precisionTier: PrecisionTier;
  readonly resolvedTierLabel: string;
  readonly isDepthReady: boolean;
  readonly crosshairId: CrosshairId;
  readonly crosshairColor: string;
  readonly onSelectCrosshairId: (id: CrosshairId) => void;
  readonly onSelectCrosshairColor: (hex: string) => void;
  readonly onSelectPrecisionTier: (tier: PrecisionTier) => void;
  readonly onTogglePause: () => void;
  readonly onOpenArmory: () => void;
  readonly onSwitchSlot: (slot: LoadoutSlot) => void;
  readonly onToggleAim: () => void;
  readonly onUseFlash: () => void;
  readonly onUseSmoke: () => void;
  readonly onFirePressIn: () => void;
  readonly onFirePressOut: () => void;
  readonly onReloadPress: () => void;
  readonly onToggleDebugBoxes: () => void;
  readonly onResetMatch: () => void;
  readonly onExitToLobby: () => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const UtilityButton: React.FC<{
  readonly label: string;
  readonly cooldownRatio: number;
  readonly cooldownSec: number;
  readonly accentColor: string;
  readonly dimmed: boolean;
  readonly onPress: () => void;
}> = ({
  label,
  cooldownRatio,
  cooldownSec,
  accentColor,
  dimmed,
  onPress,
}) => {
  const ready = cooldownSec <= 0;
  const size = 48;
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const progress = ready ? 1 : Math.max(0, Math.min(1, 1 - cooldownRatio));
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <Pressable
      onPress={onPress}
      disabled={!ready}
      style={({ pressed }) => [
        styles.utilityBtn,
        !ready && styles.disabledButton,
        dimmed && styles.reloadDimmed,
        pressed && styles.pressedScale,
      ]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(226, 232, 240, 0.14)"
          strokeWidth="2.5"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ready ? accentColor : TACTICAL_COLORS.textMuted}
          strokeWidth="2.5"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text
        style={[
          styles.utilityLabel,
          { color: ready ? accentColor : TACTICAL_COLORS.textMuted },
        ]}
      >
        {ready ? label : `${cooldownSec}s`}
      </Text>
    </Pressable>
  );
};

export const TacticalHud: React.FC<TacticalHudProps> = ({
  combat,
  matchSeconds,
  isMultiplayer,
  isDroneWaves,
  droneWaveHud,
  pingMs,
  opponentHp,
  statusBadge,
  floorScanProgress,
  flashCooldownRatio,
  flashCooldownSec,
  smokeCooldownRatio,
  smokeCooldownSec,
  isPaused,
  showDebugBoxes,
  precisionTier,
  resolvedTierLabel,
  isDepthReady,
  crosshairId,
  crosshairColor,
  onSelectCrosshairId,
  onSelectCrosshairColor,
  onSelectPrecisionTier,
  onTogglePause,
  onOpenArmory,
  onSwitchSlot,
  onToggleAim,
  onUseFlash,
  onUseSmoke,
  onFirePressIn,
  onFirePressOut,
  onReloadPress,
  onToggleDebugBoxes,
  onResetMatch,
  onExitToLobby,
}) => {
  const insets = useSafeAreaInsets();
  const hpRatio = Math.max(0, Math.min(1, combat.hp / combat.maxHp));
  const shieldRatio =
    combat.maxShieldHp > 0
      ? Math.max(0, Math.min(1, combat.shieldHp / combat.maxShieldHp))
      : 0;
  const ammoRatio = Math.max(
    0,
    Math.min(1, combat.magAmmo / combat.weapon.magSize)
  );
  const isMagEmpty = combat.magAmmo === 0;
  const accuracyPct = Math.round(getAccuracyRatio(combat) * 100);

  const leftPad = Math.max(insets.left, 16);
  const rightPad = Math.max(insets.right, 16);
  const topPad = Math.max(insets.top, 12);
  const bottomPad = Math.max(insets.bottom, 14);

  const primarySpec = WEAPONS[combat.primary.weaponId];
  const sidearmSpec = WEAPONS[combat.sidearm.weaponId];

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* Top-Left: Pause Trigger + Match Timer + OPFOR HP */}
      <View style={[styles.topLeftGroup, { top: topPad, left: leftPad }]}>
        <Pressable
          onPress={onTogglePause}
          style={({ pressed }) => [
            styles.glassPill,
            styles.pauseBtn,
            pressed && styles.pressedScale,
          ]}
          accessibilityLabel="Pause match"
        >
          <View style={styles.pauseBars}>
            <View style={styles.pauseBar} />
            <View style={styles.pauseBar} />
          </View>
        </Pressable>

        <View style={[styles.glassPill, styles.timerPill]}>
          <Text style={styles.timerText}>
            {isMultiplayer ? "1V1 " : ""}
            {formatTimer(matchSeconds)}
            {isMultiplayer && pingMs !== null ? ` · ${pingMs}ms` : ""}
          </Text>
        </View>

        {isMultiplayer && opponentHp && (
          <View style={[styles.glassPill, styles.opforPill]}>
            <Text style={styles.opforLabel}>OPFOR</Text>
            <Text style={styles.opforHpText}>{opponentHp.hp}</Text>
          </View>
        )}

        {isDroneWaves && droneWaveHud && (
          <View
            style={[
              styles.glassPill,
              styles.wavePill,
              droneWaveHud.bossActive && styles.wavePillBoss,
            ]}
          >
            <Text
              style={[
                styles.waveText,
                droneWaveHud.bossActive && { color: TACTICAL_COLORS.amber },
              ]}
            >
              {droneWaveHud.phase === "upgrade_pick"
                ? `WAVE ${droneWaveHud.wave} CLEAR · PICK PERK`
                : `WAVE ${droneWaveHud.wave} · ${droneWaveHud.remaining} DRONE${droneWaveHud.remaining === 1 ? "" : "S"}`}
            </Text>
          </View>
        )}
      </View>

      {/* Top-Right: Valorant-style ARMORY trigger */}
      <View style={[styles.topRightGroup, { top: topPad, right: rightPad }]}>
        <Pressable
          onPress={onOpenArmory}
          style={({ pressed }) => [
            styles.glassPill,
            styles.armoryBtn,
            combat.isReloading && styles.reloadDimmed,
            pressed && styles.pressedScale,
          ]}
        >
          <View style={styles.armoryAccent} />
          <Text style={styles.armoryText}>ARMORY</Text>
        </Pressable>
      </View>

      {/* Top-Center: Conditional Tactical Status Pill */}
      {statusBadge !== null && (
        <View
          pointerEvents="none"
          style={[styles.topCenterAnchor, { top: topPad }]}
        >
          <View
            style={[
              styles.glassPill,
              styles.statusPill,
              statusBadge === "+1 MAGAZINE" && styles.statusPillTeal,
              statusBadge === "KEEP TARGET IN VIEW" && styles.statusPillAmber,
            ]}
          >
            <Text style={styles.statusText}>{statusBadge}</Text>
            {statusBadge === "SCAN FLOOR FOR AMMO" && floorScanProgress > 0 && (
              <View style={styles.scanBarTrack}>
                <View
                  style={[
                    styles.scanBarFill,
                    { width: `${Math.round(floorScanProgress * 100)}%` },
                  ]}
                />
              </View>
            )}
          </View>
        </View>
      )}

      {/* Left Edge: HP + Shield Bars & Circular Glass AIM Toggle */}
      <View
        pointerEvents="box-none"
        style={[styles.leftEdgeColumn, { left: leftPad, bottom: bottomPad }]}
      >
        <View style={styles.vitalsRow}>
          <View style={styles.verticalMeterPanel}>
            <View style={styles.meterTrack}>
              <View
                style={[
                  styles.meterFill,
                  {
                    height: `${Math.round(hpRatio * 100)}%`,
                    backgroundColor:
                      hpRatio <= 0.35
                        ? TACTICAL_COLORS.coral
                        : TACTICAL_COLORS.white,
                  },
                ]}
              />
            </View>
            <Text style={styles.meterReadout}>{combat.hp}</Text>
            <Text style={styles.meterCaption}>HP</Text>
          </View>

          <View style={[styles.verticalMeterPanel, styles.shieldMeterPanel]}>
            <View style={styles.meterTrack}>
              <View
                style={[
                  styles.meterFill,
                  {
                    height: `${Math.round(shieldRatio * 100)}%`,
                    backgroundColor: TACTICAL_COLORS.teal,
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.meterReadout,
                { color: combat.shieldHp > 0 ? TACTICAL_COLORS.teal : TACTICAL_COLORS.textMuted },
              ]}
            >
              {combat.shieldHp}
            </Text>
            <Text style={styles.meterCaption}>SHD</Text>
          </View>
        </View>

        <View style={styles.leftActionRow}>
          <Pressable
            onPress={onToggleAim}
            style={({ pressed }) => [
              styles.circleButton,
              styles.aimButton,
              combat.isAiming && styles.aimButtonActive,
              combat.isReloading && styles.reloadDimmed,
              pressed && styles.pressedScale,
            ]}
          >
            <Text
              style={[
                styles.circleButtonLabel,
                combat.isAiming && { color: TACTICAL_COLORS.coral },
              ]}
            >
              AIM
            </Text>
          </Pressable>

          <UtilityButton
            label="FLASH"
            cooldownRatio={flashCooldownRatio}
            cooldownSec={flashCooldownSec}
            accentColor={TACTICAL_COLORS.amber}
            dimmed={combat.isReloading}
            onPress={onUseFlash}
          />

          <UtilityButton
            label="SMOKE"
            cooldownRatio={smokeCooldownRatio}
            cooldownSec={smokeCooldownSec}
            accentColor={TACTICAL_COLORS.teal}
            dimmed={combat.isReloading}
            onPress={onUseSmoke}
          />
        </View>
      </View>

      {/* Right Edge: Primary/Sidearm Quick-Swap + Ammo Bar + FIRE & RLD */}
      <View
        pointerEvents="box-none"
        style={[styles.rightEdgeAnchor, { right: rightPad, bottom: bottomPad }]}
      >
        {/* Bottom-Right Primary / Sidearm Quick-Swap Pill */}
        <View
          style={[
            styles.quickSwapPill,
            combat.isReloading && styles.reloadDimmed,
          ]}
        >
          <Pressable
            onPress={() => onSwitchSlot("primary")}
            style={({ pressed }) => [
              styles.quickSwapTab,
              combat.activeSlot === "primary" && styles.quickSwapTabActive,
              pressed && styles.pressedScale,
            ]}
          >
            <WeaponIcon
              weaponId={primarySpec.id}
              width={48}
              height={17}
              color={
                combat.activeSlot === "primary"
                  ? TACTICAL_COLORS.white
                  : TACTICAL_COLORS.textMuted
              }
              accentColor={TACTICAL_COLORS.teal}
            />
            <Text
              style={[
                styles.quickSwapText,
                combat.activeSlot === "primary" && { color: TACTICAL_COLORS.teal },
              ]}
            >
              {primarySpec.name.toUpperCase()}
            </Text>
          </Pressable>

          <View style={styles.quickSwapDivider} />

          <Pressable
            onPress={() => onSwitchSlot("sidearm")}
            style={({ pressed }) => [
              styles.quickSwapTab,
              combat.activeSlot === "sidearm" && styles.quickSwapTabActive,
              pressed && styles.pressedScale,
            ]}
          >
            <WeaponIcon
              weaponId={sidearmSpec.id}
              width={40}
              height={16}
              color={
                combat.activeSlot === "sidearm"
                  ? TACTICAL_COLORS.white
                  : TACTICAL_COLORS.textMuted
              }
              accentColor={TACTICAL_COLORS.teal}
            />
            <Text
              style={[
                styles.quickSwapText,
                combat.activeSlot === "sidearm" && { color: TACTICAL_COLORS.teal },
              ]}
            >
              {sidearmSpec.name.toUpperCase()}
            </Text>
          </Pressable>
        </View>

        <View style={styles.rightControlsAndAmmo}>
          <View style={styles.rightControlsRow}>
            <Pressable
              onPress={onReloadPress}
              disabled={
                combat.isReloading ||
                combat.magAmmo >= combat.weapon.magSize ||
                combat.reserveAmmo <= 0
              }
              style={({ pressed }) => [
                styles.circleButton,
                styles.reloadButton,
                (combat.isReloading ||
                  combat.magAmmo >= combat.weapon.magSize ||
                  combat.reserveAmmo <= 0) &&
                  styles.disabledButton,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.smallCircleLabel}>
                {combat.isReloading ? "..." : "RLD"}
              </Text>
            </Pressable>

            <Pressable
              onPressIn={onFirePressIn}
              onPressOut={onFirePressOut}
              style={({ pressed }) => [
                styles.circleButton,
                styles.fireButton,
                combat.isReloading && styles.reloadDimmed,
                pressed && styles.fireButtonPressed,
              ]}
            >
              <View style={styles.fireInnerRing}>
                <Text style={styles.fireLabel}>FIRE</Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.verticalMeterPanel}>
            <View style={styles.meterTrack}>
              <View
                style={[
                  styles.meterFill,
                  {
                    height: `${Math.round(ammoRatio * 100)}%`,
                    backgroundColor: isMagEmpty
                      ? TACTICAL_COLORS.coral
                      : TACTICAL_COLORS.white,
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.meterReadout,
                isMagEmpty && { color: TACTICAL_COLORS.coral },
              ]}
            >
              {combat.magAmmo}
            </Text>
            <Text style={styles.meterCaption}>/ {combat.reserveAmmo}</Text>
          </View>
        </View>
      </View>

      {/* Pause & Field Calibration Modal */}
      <Modal
        visible={isPaused}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onTogglePause}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>MATCH PAUSED</Text>
              <Pressable
                onPress={onToggleDebugBoxes}
                style={({ pressed }) => [
                  styles.debugIconButton,
                  showDebugBoxes && styles.debugIconButtonActive,
                  pressed && styles.pressedScale,
                ]}
                accessibilityLabel="Toggle YOLO calibration overlay"
              >
                <Text
                  style={[
                    styles.debugIconText,
                    showDebugBoxes && { color: TACTICAL_COLORS.teal },
                  ]}
                >
                  [DBG]
                </Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.modalBodyScroll}
            >
              <View style={styles.telemetryGrid}>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {combat.telemetry.shotsFired}
                  </Text>
                  <Text style={styles.telemetryLabel}>FIRED</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>{accuracyPct}%</Text>
                  <Text style={styles.telemetryLabel}>ACCURACY</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {combat.telemetry.headshots}
                  </Text>
                  <Text style={styles.telemetryLabel}>HEADSHOTS</Text>
                </View>
                <View style={styles.telemetryCell}>
                  <Text style={styles.telemetryValue}>
                    {combat.telemetry.totalDamage}
                  </Text>
                  <Text style={styles.telemetryLabel}>DAMAGE</Text>
                </View>
              </View>

              <View style={styles.precisionSection}>
                <View style={styles.precisionHeaderRow}>
                  <Text style={styles.precisionTitle}>AR PRECISION MODE</Text>
                  <Text
                    style={[
                      styles.depthBadge,
                      isDepthReady && { color: TACTICAL_COLORS.teal },
                    ]}
                  >
                    {isDepthReady ? "DEPTH READY" : "SILHOUETTE MODE"}
                  </Text>
                </View>
                <View style={styles.precisionButtonsRow}>
                  {PRECISION_TIER_OPTIONS.map((opt) => {
                    const active = precisionTier === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => onSelectPrecisionTier(opt.id)}
                        style={({ pressed }) => [
                          styles.precisionBtn,
                          active && styles.precisionBtnActive,
                          pressed && styles.pressedScale,
                        ]}
                      >
                        <Text
                          style={[
                            styles.precisionBtnText,
                            active && styles.precisionBtnTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={styles.precisionSub}>
                  {resolvedTierLabel} · MOVE {combat.shooterSpeedMps.toFixed(2)} m/s
                </Text>
              </View>

              <View style={styles.crosshairSection}>
                <CrosshairSelector
                  selectedId={crosshairId}
                  selectedColor={crosshairColor}
                  onSelectId={onSelectCrosshairId}
                  onSelectColor={onSelectCrosshairColor}
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                onPress={onTogglePause}
                style={({ pressed }) => [
                  styles.modalBtnPrimary,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.modalBtnPrimaryText}>RESUME</Text>
              </Pressable>
              {!isMultiplayer && (
                <Pressable
                  onPress={onResetMatch}
                  style={({ pressed }) => [
                    styles.modalBtnSecondary,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <Text style={styles.modalBtnSecondaryText}>RESET</Text>
                </Pressable>
              )}
              <Pressable
                onPress={onExitToLobby}
                style={({ pressed }) => [
                  styles.modalBtnSecondary,
                  pressed && styles.pressedScale,
                ]}
              >
                <Text style={styles.modalBtnSecondaryText}>EXIT</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  topLeftGroup: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  topRightGroup: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
  },
  glassPill: {
    backgroundColor: TACTICAL_COLORS.glassBg,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    borderRadius: 6,
  },
  pauseBtn: {
    width: 38,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  pauseBars: {
    flexDirection: "row",
    gap: 4,
  },
  pauseBar: {
    width: 3,
    height: 12,
    borderRadius: 1,
    backgroundColor: TACTICAL_COLORS.textPrimary,
  },
  timerPill: {
    height: 34,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  opforPill: {
    height: 34,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderColor: "rgba(255, 70, 85, 0.55)",
  },
  opforLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "700",
    color: TACTICAL_COLORS.coral,
    letterSpacing: 1.0,
  },
  opforHpText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  wavePill: {
    height: 34,
    paddingHorizontal: 11,
    justifyContent: "center",
    borderColor: "rgba(45, 212, 191, 0.5)",
  },
  wavePillBoss: {
    borderColor: "rgba(245, 158, 11, 0.72)",
  },
  waveText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "800",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.0,
  },
  timerText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
  armoryBtn: {
    height: 34,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderColor: TACTICAL_COLORS.teal,
  },
  armoryAccent: {
    width: 4,
    height: 14,
    backgroundColor: TACTICAL_COLORS.teal,
    transform: [{ skewX: "-14deg" }],
  },
  armoryText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.3,
  },
  topCenterAnchor: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignItems: "center",
    minWidth: 160,
  },
  statusPillTeal: {
    borderColor: TACTICAL_COLORS.teal,
  },
  statusPillAmber: {
    borderColor: TACTICAL_COLORS.amber,
  },
  statusText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.3,
  },
  scanBarTrack: {
    marginTop: 5,
    width: 132,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "rgba(226, 232, 240, 0.16)",
    overflow: "hidden",
  },
  scanBarFill: {
    height: "100%",
    backgroundColor: TACTICAL_COLORS.teal,
  },
  leftEdgeColumn: {
    position: "absolute",
    alignItems: "flex-start",
    gap: 12,
  },
  vitalsRow: {
    flexDirection: "row",
    gap: 6,
  },
  leftActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  utilityBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: TACTICAL_COLORS.glassBg,
    alignItems: "center",
    justifyContent: "center",
  },
  utilityLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  rightEdgeAnchor: {
    position: "absolute",
    alignItems: "flex-end",
    gap: 10,
  },
  quickSwapPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: TACTICAL_COLORS.glassBg,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    borderRadius: 6,
    overflow: "hidden",
  },
  quickSwapTab: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: "center",
    gap: 2,
  },
  quickSwapTabActive: {
    backgroundColor: TACTICAL_COLORS.tealGlow,
  },
  quickSwapDivider: {
    width: 1,
    height: 24,
    backgroundColor: TACTICAL_COLORS.glassBorder,
  },
  quickSwapText: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "800",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.6,
  },
  rightControlsAndAmmo: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 14,
  },
  rightControlsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
  },
  verticalMeterPanel: {
    width: 46,
    paddingVertical: 9,
    paddingHorizontal: 5,
    alignItems: "center",
    backgroundColor: TACTICAL_COLORS.glassBg,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    borderRadius: 6,
  },
  shieldMeterPanel: {
    borderColor: "rgba(45, 212, 191, 0.35)",
  },
  meterTrack: {
    width: 5,
    height: 78,
    borderRadius: 2.5,
    backgroundColor: "rgba(226, 232, 240, 0.14)",
    justifyContent: "flex-end",
    overflow: "hidden",
    marginBottom: 7,
  },
  meterFill: {
    width: "100%",
    borderRadius: 2.5,
  },
  meterReadout: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  meterCaption: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    color: TACTICAL_COLORS.textMuted,
    marginTop: 1,
  },
  circleButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: TACTICAL_COLORS.glassBg,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  aimButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  aimButtonActive: {
    borderColor: TACTICAL_COLORS.coral,
    backgroundColor: TACTICAL_COLORS.crimsonGlow,
  },
  circleButtonLabel: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.1,
  },
  reloadButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  smallCircleLabel: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 0.9,
  },
  fireButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderColor: TACTICAL_COLORS.glassBorderActive,
  },
  fireButtonPressed: {
    borderColor: TACTICAL_COLORS.coral,
    backgroundColor: TACTICAL_COLORS.crimsonGlow,
    transform: [{ scale: 0.94 }],
  },
  fireInnerRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  fireLabel: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.4,
  },
  disabledButton: {
    opacity: 0.4,
  },
  reloadDimmed: {
    opacity: 0.42,
  },
  pressedScale: {
    transform: [{ scale: 0.95 }],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 11, 16, 0.74)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: 510,
    maxWidth: "94%",
    maxHeight: "90%",
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    borderRadius: 8,
    padding: 16,
  },
  modalBodyScroll: {
    flexGrow: 0,
    marginBottom: 12,
  },
  crosshairSection: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.5,
  },
  debugIconButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  debugIconButtonActive: {
    borderColor: TACTICAL_COLORS.teal,
  },
  debugIconText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
  },
  telemetryGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    marginBottom: 16,
  },
  telemetryCell: {
    alignItems: "center",
    flex: 1,
  },
  telemetryValue: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  telemetryLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.textMuted,
    marginTop: 2,
    letterSpacing: 0.8,
  },
  precisionSection: {
    marginBottom: 14,
  },
  precisionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  precisionTitle: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.1,
  },
  depthBadge: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.amber,
    letterSpacing: 0.8,
  },
  precisionButtonsRow: {
    flexDirection: "row",
    gap: 6,
  },
  precisionBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 34, 0.75)",
  },
  precisionBtnActive: {
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: TACTICAL_COLORS.tealGlow,
  },
  precisionBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.7,
  },
  precisionBtnTextActive: {
    color: TACTICAL_COLORS.teal,
  },
  precisionSub: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.textMuted,
    marginTop: 6,
    letterSpacing: 0.6,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalBtnPrimary: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.teal,
    alignItems: "center",
  },
  modalBtnPrimaryText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "900",
    color: "#0B1016",
    letterSpacing: 1.2,
  },
  modalBtnSecondary: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    alignItems: "center",
  },
  modalBtnSecondaryText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
});
