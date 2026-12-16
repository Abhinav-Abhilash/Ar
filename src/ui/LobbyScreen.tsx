import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ConnectionStatus } from "../net/MultiplayerClient";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

export type LobbyMode = "menu" | "hosting" | "joining";

interface LobbyScreenProps {
  readonly serverUrl: string;
  readonly connectionStatus: ConnectionStatus;
  readonly lobbyMode: LobbyMode;
  readonly roomCode: string | null;
  readonly playersCount: number;
  readonly errorMessage: string | null;
  readonly onChangeServerUrl: (url: string) => void;
  readonly onSelectSolo: () => void;
  readonly onSelectHost: () => void;
  readonly onSelectJoinTab: () => void;
  readonly onSubmitJoinCode: (code: string) => void;
  readonly onStartHostedMatch: () => void;
  readonly onCancelRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  serverUrl,
  connectionStatus,
  lobbyMode,
  roomCode,
  playersCount,
  errorMessage,
  onChangeServerUrl,
  onSelectSolo,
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
      ? TACTICAL_COLORS.emerald
      : connectionStatus === "connecting" || connectionStatus === "reconnecting"
        ? TACTICAL_COLORS.amber
        : TACTICAL_COLORS.textMuted;

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16),
          paddingLeft: Math.max(insets.left, 24),
          paddingRight: Math.max(insets.right, 24),
        },
      ]}
    >
      {/* Top Bar: Brand + Relay Config */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.brandTag}>AR TACTICAL LASER TAG</Text>
          <Text style={styles.brandSub}>YOLOE ON-DEVICE VISION // VIRO AR</Text>
        </View>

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
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={styles.relayBadgeText} numberOfLines={1}>
            RELAY: {serverUrl}
          </Text>
        </Pressable>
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
              Calibrate person detection, ADS optics, and floor-scan ammo loops.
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
            <Text style={styles.cardKicker}>CREATE 1V1 ROOM</Text>
            <Text style={styles.cardTitle}>HOST 1V1</Text>
            <Text style={styles.cardDesc}>
              Generate a 4-character room code for a 180s / 250 HP duel.
            </Text>
          </Pressable>

          <Pressable
            onPress={onSelectJoinTab}
            style={({ pressed }) => [
              styles.modeCard,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.cardKicker}>ENTER ROOM CODE</Text>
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
                  setJoinCodeInput(text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4))
                }
                placeholder="ABCD"
                placeholderTextColor="rgba(245, 247, 250, 0.25)"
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050505",
    justifyContent: "space-between",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandTag: {
    fontFamily: MONO_FONT,
    fontSize: 18,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 2.0,
  },
  brandSub: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.2,
    marginTop: 2,
  },
  relayBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: 320,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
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
    letterSpacing: 0.6,
  },
  serverBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  serverInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: TACTICAL_COLORS.textPrimary,
  },
  serverSaveBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: TACTICAL_COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  serverSaveText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "800",
    color: "#050505",
    letterSpacing: 1.1,
  },
  errorBanner: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: TACTICAL_COLORS.crimsonGlow,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.crimson,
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
    gap: 14,
    paddingVertical: 14,
  },
  modeCard: {
    flex: 1,
    height: "86%",
    maxHeight: 210,
    padding: 18,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    justifyContent: "space-between",
  },
  modeCardSolo: {
    borderColor: "rgba(255, 255, 255, 0.24)",
  },
  modeCardAccent: {
    borderColor: "rgba(255, 36, 58, 0.55)",
    backgroundColor: "rgba(255, 36, 58, 0.06)",
  },
  cardKicker: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.2,
  },
  cardTitle: {
    fontFamily: MONO_FONT,
    fontSize: 20,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.4,
    marginVertical: 6,
  },
  cardDesc: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    lineHeight: 16,
    color: TACTICAL_COLORS.textMuted,
  },
  roomPanel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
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
    fontSize: 44,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 10,
  },
  roomStatusText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: TACTICAL_COLORS.emerald,
    letterSpacing: 1.0,
  },
  codeInput: {
    width: 210,
    height: 58,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorderActive,
    fontFamily: MONO_FONT,
    fontSize: 28,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    textAlign: "center",
    letterSpacing: 8,
  },
  roomActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  primaryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: TACTICAL_COLORS.crimson,
  },
  primaryBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "800",
    color: TACTICAL_COLORS.white,
    letterSpacing: 1.3,
  },
  secondaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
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
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
