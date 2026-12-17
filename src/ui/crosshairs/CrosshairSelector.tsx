import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MONO_FONT, TACTICAL_COLORS } from "../tacticalTheme";
import {
  CROSSHAIR_COLORS,
  CROSSHAIR_PRESETS,
  type CrosshairId,
} from "./index";

interface CrosshairSelectorProps {
  readonly selectedId: CrosshairId;
  readonly selectedColor: string;
  readonly onSelectId: (id: CrosshairId) => void;
  readonly onSelectColor: (hex: string) => void;
}

export const CrosshairSelector: React.FC<CrosshairSelectorProps> = ({
  selectedId,
  selectedColor,
  onSelectId,
  onSelectColor,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>CROSSHAIR STYLE</Text>
      <View style={styles.grid}>
        {CROSSHAIR_PRESETS.map(({ id, name, tag, Component }) => {
          const active = id === selectedId;
          return (
            <Pressable
              key={id}
              onPress={() => onSelectId(id)}
              style={[styles.card, active && styles.cardActive]}
            >
              <View style={styles.previewBox}>
                <Component
                  color={selectedColor}
                  bloom={0}
                  isAiming={false}
                  isWideCone={false}
                  size={44}
                />
              </View>
              <Text style={[styles.name, active && styles.nameActive]}>
                {name.toUpperCase()}
              </Text>
              <Text style={styles.tag}>{tag}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.sectionLabel, { marginTop: 12 }]}>RETICLE COLOR</Text>
      <View style={styles.colorRow}>
        {CROSSHAIR_COLORS.map((c) => {
          const active = c.hex === selectedColor;
          return (
            <Pressable
              key={c.id}
              onPress={() => onSelectColor(c.hex)}
              style={[styles.swatchWrap, active && styles.swatchWrapActive]}
            >
              <View style={[styles.swatch, { backgroundColor: c.hex }]} />
              <Text style={styles.swatchLabel}>{c.label.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: "100%" },
  sectionLabel: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.5,
    color: "rgba(255,255,255,0.6)",
    marginBottom: 8,
  },
  grid: {
    flexDirection: "row",
    gap: 8,
  },
  card: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    backgroundColor: "rgba(5,5,5,0.75)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 4,
  },
  cardActive: {
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: "rgba(45,212,191,0.12)",
  },
  previewBox: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 4,
    marginBottom: 6,
  },
  name: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,255,255,0.85)",
  },
  nameActive: {
    color: TACTICAL_COLORS.teal,
  },
  tag: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    color: "rgba(255,255,255,0.45)",
    marginTop: 2,
  },
  colorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  swatchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: "rgba(5,5,5,0.75)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 4,
  },
  swatchWrapActive: {
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: "rgba(45,212,191,0.12)",
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.6)",
  },
  swatchLabel: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: "rgba(255,255,255,0.85)",
  },
});
