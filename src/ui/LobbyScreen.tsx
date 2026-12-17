import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShieldId, SHIELDS, WeaponId, WEAPONS } from "../game-core/weapons";
import type { ConnectionStatus } from "../net/MultiplayerClient";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";
import { ShieldIcon, WeaponIcon } from "./WeaponIcons";

export type LobbyMode = "menu" | "hosting" | "joining";

interface LobbyScreenProps {
  readonly serverUrl: string;
  readonly connectionStatus: ConnectionStatus;
  readonly pingMs: number | null;
  readonly lobbyMode: LobbyMode;
  readonly roomCode: string | null;
  readonly playersCount: number;
  readonly errorMessage: string | null;
  readonly primaryWeaponId: WeaponId;
  readonly sidearmWeaponId: WeaponId;
  readonly shieldId: ShieldId | null;
  readonly onOpenArmory: () => void;
  readonly onChangeServerUrl: (url: string) => void;
  readonly onSelectSolo: () => void;
  readonly onSelectDroneWaves: () => void;
  readonly onSelectHost: () => void;
  readonly onSelectJoinTab: () => void;
  readonly onSubmitJoinCode: (code: string) => void;
  readonly onStartHostedMatch: () => void;
  readonly onCancelRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  serverUrl,
  connectionStatus,
  pingMs,
  lobbyMode,
  roomCode,
  playersCount,
  errorMessage,
  primaryWeaponId,
  sidearmWeaponId,
  shieldId,
  onOpenArmory,
  onChangeServerUrl,
  onSelectSolo,
  onSelectDroneWaves,
  onSelectHost,
  onSelectJoinTab,
  onSubmitJoinCode,
  onStartHostedMatch,
  onCancelRoom,
}) => {
  const insets = useSafeAreaInsets();
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [editingServer, setEditingServer] = useState(false);
  const [serverDraft, setServerDraft] = useState(serverUrl);

  const handleSaveServer = () => {
    onChangeServerUrl(serverDraft);
    setEditingServer(false);
  };

  const statusColor =
    connectionStatus === "connected"
      ? TACTICAL_COLORS.teal
      : connectionStatus === "connecting" || connectionStatus === "reconnecting"
        ? TACTICAL_COLORS.amber
        : TACTICAL_COLORS.textMuted;

  const primarySpec = WEAPONS[primaryWeaponId];
  const sidearmSpec = WEAPONS[sidearmWeaponId];
  const shieldSpec = shieldId ? SHIELDS[shieldId] : null;

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 14),
          paddingBottom: Math.max(insets.bottom, 14),
          paddingLeft: Math.max(insets.left, 22),
          paddingRight: Math.max(insets.right, 22),
        },
      ]}
    >
      {/* Top Bar: Valorant Brand + Relay / Ping + Direct ARMORY Access */}
      <View style={styles.headerRow}>
        <View style={styles.brandGroup}>
          <View style={styles.brandSlash} />
          <View>
            <Text style={styles.brandTag}>AR TACTICAL LASER TAG</Text>
            <Text style={styles.brandSub}>
              YOLOE ON-DEVICE VISION // VIRO AR
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            onPress={() => {
              setServerDraft(serverUrl);
              setEditingServer((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.relayBadge,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[styles.statusDot, { backgroundColor: statusColor }]}
            />
            <Text style={styles.relayBadgeText} numberOfLines={1}>
              {pingMs !== null ? `${pingMs}ms · ` : ""}
              {serverUrl}
            </Text>
          </Pressable>

          <Pressable
            onPress={onOpenArmory}
            style={({ pressed }) => [
              styles.armoryBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.armoryBtnText}>ARMORY</Text>
          </Pressable>
        </View>
      </View>

      {editingServer && (
        <View style={styles.serverBar}>
          <TextInput
            value={serverDraft}
            onChangeText={setServerDraft}
            placeholder="ws://192.168.1.100:8080"
            placeholderTextColor={TACTICAL_COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.serverInput}
          />
          <Pressable
            onPress={handleSaveServer}
            style={({ pressed }) => [
              styles.serverSaveBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.serverSaveText}>APPLY</Text>
          </Pressable>
        </View>
      )}

      {errorMessage !== null && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      )}

      {/* Main Content */}
      {lobbyMode === "menu" && (
        <View style={styles.cardsRow}>
          <Pressable
            onPress={onSelectSolo}
            style={({ pressed }) => [
              styles.modeCard,
              styles.modeCardSolo,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.cardKicker}>OFFLINE PRACTICE</Text>
            <Text style={styles.cardTitle}>SOLO RANGE</Text>
            <Text style={styles.cardDesc}>
              Calibrate person detection, depth cover blocking & floor-scan ammo.
            </Text>
          </Pressable>

          <Pressable
            onPress={onSelectDroneWaves}
            style={({ pressed }) => [
              styles.modeCard,
              styles.modeCardAmber,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.cardKicker, { color: TACTICAL_COLORS.amber }]}>
              6DOF AR SURVIVAL
            </Text>
            <Text style={styles.cardTitle}>DRONE WAVES</Text>
            <Text style={styles.cardDesc}>
              Fight Scout, Heavy & Boss drones, shoot drops & upgrade cores.
            </Text>
          </Pressable>

          <Pressable
            onPress={onSelectHost}
            style={({ pressed }) => [
              styles.modeCard,
              styles.modeCardAccent,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.cardKicker, { color: TACTICAL_COLORS.coral }]}>
              CREATE 1V1 ROOM
            </Text>
            <Text style={styles.cardTitle}>HOST 1V1</Text>
            <Text style={styles.cardDesc}>
              4-character room code, 180s timer, 250 HP + shield & regen.
            </Text>
          </Pressable>

          <Pressable
            onPress={onSelectJoinTab}
            style={({ pressed }) => [
              styles.modeCard,
              styles.modeCardTeal,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.cardKicker, { color: TACTICAL_COLORS.teal }]}>
              ENTER ROOM CODE
            </Text>
            <Text style={styles.cardTitle}>JOIN 1V1</Text>
            <Text style={styles.cardDesc}>
              Connect to an active host room using a 4-character code.
            </Text>
          </Pressable>
        </View>
      )}

      {lobbyMode === "hosting" && (
        <View style={styles.roomPanel}>
          <Text style={styles.roomKicker}>ROOM CODE</Text>
          <Text style={styles.roomCodeDisplay}>{roomCode ?? "----"}</Text>
          <Text style={styles.roomStatusText}>
            {playersCount >= 2
              ? "OPPONENT CONNECTED (2/2) — READY"
              : "WAITING FOR OPPONENT (1/2)..."}
          </Text>

          <View style={styles.roomActions}>
            <Pressable
              onPress={onStartHostedMatch}
              disabled={playersCount < 2}
              style={({ pressed }) => [
                styles.primaryBtn,
                playersCount < 2 && styles.disabledBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>START MATCH</Text>
            </Pressable>

            <Pressable
              onPress={onCancelRoom}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>CANCEL</Text>
            </Pressable>
          </View>
        </View>
      )}

      {lobbyMode === "joining" && (
        <View style={styles.roomPanel}>
          {roomCode ? (
            <>
              <Text style={styles.roomKicker}>CONNECTED TO ROOM</Text>
              <Text style={styles.roomCodeDisplay}>{roomCode}</Text>
              <Text style={styles.roomStatusText}>
                WAITING FOR HOST TO START MATCH...
              </Text>
              <View style={styles.roomActions}>
                <Pressable
                  onPress={onCancelRoom}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryBtnText}>LEAVE ROOM</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.roomKicker}>ENTER 4-CHAR ROOM CODE</Text>
              <TextInput
                value={joinCodeInput}
                onChangeText={(text) =>
                  setJoinCodeInput(
                    text
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 4)
                  )
                }
                placeholder="ABCD"
                placeholderTextColor="rgba(226, 232, 240, 0.25)"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={4}
                style={styles.codeInput}
              />
              <View style={styles.roomActions}>
                <Pressable
                  onPress={() => onSubmitJoinCode(joinCodeInput)}
                  disabled={joinCodeInput.length !== 4}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    joinCodeInput.length !== 4 && styles.disabledBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>CONNECT</Text>
                </Pressable>

                <Pressable
                  onPress={onCancelRoom}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.secondaryBtnText}>BACK</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      )}

      {/* Bottom Equipped Loadout Strip */}
      <Pressable
        onPress={onOpenArmory}
        style={({ pressed }) => [
          styles.loadoutStrip,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.loadoutItem}>
          <Text style={styles.loadoutLabel}>PRIMARY</Text>
          <WeaponIcon weaponId={primaryWeaponId} width={54} height={20} />
          <Text style={styles.loadoutName}>
            {primarySpec.name.toUpperCase()}
          </Text>
        </View>

        <View style={styles.loadoutDivider} />

        <View style={styles.loadoutItem}>
          <Text style={styles.loadoutLabel}>SIDEARM</Text>
          <WeaponIcon weaponId={sidearmWeaponId} width={44} height={18} />
          <Text style={styles.loadoutName}>
            {sidearmSpec.name.toUpperCase()}
          </Text>
        </View>

        <View style={styles.loadoutDivider} />

        <View style={styles.loadoutItem}>
          <Text style={styles.loadoutLabel}>SHIELD</Text>
          {shieldId ? (
            <ShieldIcon shieldId={shieldId} size={20} />
          ) : null}
          <Text
            style={[
              styles.loadoutName,
              shieldSpec && { color: TACTICAL_COLORS.teal },
            ]}
          >
            {shieldSpec
              ? `${shieldSpec.name.toUpperCase()} (+${shieldSpec.shieldHp})`
              : "NONE (0)"}
          </Text>
        </View>

        <Text style={styles.loadoutHint}>TAP TO EDIT LOADOUT</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1016",
    justifyContent: "space-between",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandSlash: {
    width: 5,
    height: 30,
    backgroundColor: TACTICAL_COLORS.coral,
    transform: [{ skewX: "-14deg" }],
  },
  brandTag: {
    fontFamily: MONO_FONT,
    fontSize: 17,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 2.0,
  },
  brandSub: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.2,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  relayBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    maxWidth: 250,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  relayBadgeText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  armoryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.tealGlow,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  armoryBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.4,
  },
  serverBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 8,
  },
  serverInput: {
    flex: 1,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: TACTICAL_COLORS.textPrimary,
  },
  serverSaveBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  serverSaveText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: "#0B1016",
    letterSpacing: 1.1,
  },
  errorBanner: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.crimsonGlow,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.coral,
  },
  errorText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 0.6,
  },
  cardsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  modeCard: {
    flex: 1,
    height: "90%",
    maxHeight: 180,
    padding: 12,
    borderRadius: 6,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    justifyContent: "space-between",
  },
  modeCardSolo: {
    borderColor: "rgba(226, 232, 240, 0.28)",
  },
  modeCardAmber: {
    borderColor: "rgba(245, 158, 11, 0.62)",
    backgroundColor: "rgba(245, 158, 11, 0.08)",
  },
  modeCardAccent: {
    borderColor: "rgba(255, 70, 85, 0.65)",
    backgroundColor: "rgba(255, 70, 85, 0.08)",
  },
  modeCardTeal: {
    borderColor: "rgba(45, 212, 191, 0.55)",
    backgroundColor: "rgba(45, 212, 191, 0.06)",
  },
  cardKicker: {
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    fontWeight: "800",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.0,
  },
  cardTitle: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
  cardDesc: {
    fontFamily: MONO_FONT,
    fontSize: 9.5,
    lineHeight: 14,
    color: TACTICAL_COLORS.textMuted,
  },
  roomPanel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  roomKicker: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.6,
  },
  roomCodeDisplay: {
    fontFamily: MONO_FONT,
    fontSize: 42,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 10,
  },
  roomStatusText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.0,
  },
  codeInput: {
    width: 210,
    height: 54,
    borderRadius: 6,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
    fontFamily: MONO_FONT,
    fontSize: 26,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    textAlign: "center",
    letterSpacing: 8,
  },
  roomActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  primaryBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.coral,
  },
  primaryBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "900",
    color: TACTICAL_COLORS.white,
    letterSpacing: 1.3,
  },
  secondaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    backgroundColor: TACTICAL_COLORS.glassCard,
  },
  secondaryBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
  disabledBtn: {
    opacity: 0.35,
  },
  loadoutStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  loadoutItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  loadoutLabel: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.9,
  },
  loadoutName: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  loadoutDivider: {
    width: 1,
    height: 18,
    backgroundColor: TACTICAL_COLORS.glassBorder,
  },
  loadoutHint: {
    marginLeft: "auto",
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "800",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.0,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
