import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CombatState,
  getAccuracyRatio,
  LoadoutSlot,
} from "../game-core/combatEngine";
import { WEAPONS } from "../game-core/weapons";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";
import { WeaponIcon } from "./WeaponIcons";

export type TacticalStatusBadge =
  | "RELOADING"
  | "+1 MAGAZINE"
  | "SCAN FLOOR FOR AMMO"
  | "KEEP TARGET IN VIEW"
  | null;

interface TacticalHudProps {
  readonly combat: CombatState;
  readonly matchSeconds: number;
  readonly isMultiplayer: boolean;
  readonly opponentHp: { hp: number; maxHp: number } | null;
  readonly statusBadge: TacticalStatusBadge;
  readonly floorScanProgress: number;
  readonly isPaused: boolean;
  readonly showDebugBoxes: boolean;
  readonly onTogglePause: () => void;
  readonly onOpenArmory: () => void;
  readonly onSwitchSlot: (slot: LoadoutSlot) => void;
  readonly onToggleAim: () => void;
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

export const TacticalHud: React.FC<TacticalHudProps> = ({
  combat,
  matchSeconds,
  isMultiplayer,
  opponentHp,
  statusBadge,
  floorScanProgress,
  isPaused,
  showDebugBoxes,
  onTogglePause,
  onOpenArmory,
  onSwitchSlot,
  onToggleAim,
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
          </Text>
        </View>

        {isMultiplayer && opponentHp && (
          <View style={[styles.glassPill, styles.opforPill]}>
            <Text style={styles.opforLabel}>OPFOR</Text>
            <Text style={styles.opforHpText}>{opponentHp.hp}</Text>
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

        <Pressable
          onPress={onToggleAim}
          style={({ pressed }) => [
            styles.circleButton,
            styles.aimButton,
            combat.isAiming && styles.aimButtonActive,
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
      </View>

      {/* Right Edge: Primary/Sidearm Quick-Swap + Ammo Bar + FIRE & RLD */}
      <View
        pointerEvents="box-none"
        style={[styles.rightEdgeAnchor, { right: rightPad, bottom: bottomPad }]}
      >
        {/* Bottom-Right Primary / Sidearm Quick-Swap Pill */}
        <View style={styles.quickSwapPill}>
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
    width: 350,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    borderRadius: 8,
    padding: 18,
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
