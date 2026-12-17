import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

interface FlashbangOverlayProps {
  readonly flashPulseId: number;
}

export const FlashbangOverlay: React.FC<FlashbangOverlayProps> = ({
  flashPulseId,
}) => {
  const [flashAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (flashPulseId === 0) {
      return;
    }

    flashAnim.setValue(0);

    const sequence = Animated.sequence([
      Animated.timing(flashAnim, {
        toValue: 1,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.delay(560),
      Animated.timing(flashAnim, {
        toValue: 0,
        duration: 1550,
        useNativeDriver: true,
      }),
    ]);

    sequence.start();
    return () => sequence.stop();
  }, [flashAnim, flashPulseId]);

  if (flashPulseId === 0) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.whiteout,
        { opacity: flashAnim },
      ]}
    >
      <View style={styles.badge}>
        <Text style={styles.badgeText}>FLASHED</Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  whiteout: {
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: "rgba(11, 16, 22, 0.14)",
  },
  badgeText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: TACTICAL_COLORS.coral,
    letterSpacing: 2.0,
  },
});
