import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { MatchEndReason, PlayerMatchStats } from "../net/MultiplayerClient";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

export interface PostMatchSummary {
  readonly outcome: "VICTORY" | "DEFEAT" | "DRAW";
  readonly reason: MatchEndReason;
  readonly localStats: PlayerMatchStats;
}

interface PostMatchOverlayProps {
  readonly summary: PostMatchSummary | null;
  readonly rematchRequested: boolean;
  readonly rematchReadyCount: number;
  readonly totalPlayers: number;
  readonly onRematch: () => void;
  readonly onExitToLobby: () => void;
}

function formatReason(reason: MatchEndReason): string {
  switch (reason) {
    case "elimination":
      return "ELIMINATION";
    case "timeout":
      return "TIME EXPIRED";
    case "forfeit":
      return "OPPONENT DISCONNECTED";
  }
}

export const PostMatchOverlay: React.FC<PostMatchOverlayProps> = ({
  summary,
  rematchRequested,
  rematchReadyCount,
  totalPlayers,
  onRematch,
  onExitToLobby,
}) => {
  if (!summary) {
    return null;
  }

  const isVictory = summary.outcome === "VICTORY";
  const accentColor = isVictory
    ? TACTICAL_COLORS.emerald
    : summary.outcome === "DEFEAT"
      ? TACTICAL_COLORS.crimson
      : TACTICAL_COLORS.amber;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderColor: accentColor }]}>
          <Text style={[styles.outcomeTitle, { color: accentColor }]}>
            {summary.outcome}
          </Text>
          <Text style={styles.reasonSubtitle}>
            {formatReason(summary.reason)}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{summary.localStats.kills}</Text>
              <Text style={styles.statLabel}>ELIMINATIONS</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{summary.localStats.deaths}</Text>
              <Text style={styles.statLabel}>DEATHS</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>
                {summary.localStats.accuracyPct}%
              </Text>
              <Text style={styles.statLabel}>ACCURACY</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>
                {summary.localStats.totalDamage}
              </Text>
              <Text style={styles.statLabel}>TOTAL DMG</Text>
            </View>
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              onPress={onRematch}
              disabled={rematchRequested}
              style={({ pressed }) => [
                styles.rematchBtn,
                rematchRequested && styles.rematchBtnWaiting,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.rematchText}>
                {rematchRequested
                  ? `WAITING (${rematchReadyCount}/${totalPlayers})`
                  : "RUN IT BACK"}
              </Text>
            </Pressable>

            <Pressable
              onPress={onExitToLobby}
              style={({ pressed }) => [
                styles.exitBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.exitText}>LOBBY</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 5, 5, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: 440,
    padding: 22,
    borderRadius: 16,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1.5,
  },
  outcomeTitle: {
    fontFamily: MONO_FONT,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 4,
    textAlign: "center",
  },
  reasonSubtitle: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.6,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 18,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    marginBottom: 18,
  },
  statCell: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontFamily: MONO_FONT,
    fontSize: 20,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  statLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.9,
    marginTop: 3,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  rematchBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: TACTICAL_COLORS.white,
    alignItems: "center",
  },
  rematchBtnWaiting: {
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  rematchText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "800",
    color: "#050505",
    letterSpacing: 1.4,
  },
  exitBtn: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    alignItems: "center",
  },
  exitText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
});
