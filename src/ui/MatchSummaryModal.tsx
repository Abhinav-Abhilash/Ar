import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { MatchEndReason, PlayerMatchStats } from "../net/MultiplayerClient";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

export interface MatchSummary {
  readonly outcome: "VICTORY" | "DEFEAT" | "DRAW";
  readonly reason: MatchEndReason;
  readonly localStats: PlayerMatchStats;
}

interface MatchSummaryModalProps {
  readonly summary: MatchSummary | null;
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

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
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
    ? TACTICAL_COLORS.teal
    : summary.outcome === "DEFEAT"
      ? TACTICAL_COLORS.coral
      : TACTICAL_COLORS.amber;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderColor: accentColor }]}>
          <View style={styles.headerRow}>
            <View style={[styles.accentBar, { backgroundColor: accentColor }]} />
            <Text style={[styles.outcomeTitle, { color: accentColor }]}>
              {summary.outcome}
            </Text>
          </View>
          <Text style={styles.reasonSubtitle}>
            {formatReason(summary.reason)}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{summary.localStats.kills}</Text>
              <Text style={styles.statLabel}>ELIMS</Text>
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
                {summary.localStats.headshots}
              </Text>
              <Text style={styles.statLabel}>HEADSHOTS</Text>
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
    backgroundColor: "rgba(11, 16, 22, 0.86)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: 480,
    padding: 22,
    borderRadius: 8,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1.5,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  accentBar: {
    width: 6,
    height: 28,
    transform: [{ skewX: "-14deg" }],
  },
  outcomeTitle: {
    fontFamily: MONO_FONT,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 4,
  },
  reasonSubtitle: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.6,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 16,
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
    fontSize: 19,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  statLabel: {
    fontFamily: MONO_FONT,
    fontSize: 8,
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
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.teal,
    alignItems: "center",
  },
  rematchBtnWaiting: {
    backgroundColor: "rgba(45, 212, 191, 0.28)",
  },
  rematchText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: "900",
    color: "#0B1016",
    letterSpacing: 1.4,
  },
  exitBtn: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 5,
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

