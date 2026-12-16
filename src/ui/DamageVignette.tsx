import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

interface DamageVignetteProps {
  readonly hp: number;
  readonly maxHp: number;
  /** Incrementing token whenever an incoming DAMAGE_TAKEN event arrives. */
  readonly damagePulseId: number;
}

export const DamageVignette: React.FC<DamageVignetteProps> = ({
  hp,
  maxHp,
  damagePulseId,
}) => {
  const [pulseAnim] = useState(() => new Animated.Value(0));
  const [lowHpAnim] = useState(() => new Animated.Value(0));

  const hpRatio = maxHp > 0 ? hp / maxHp : 1;
  const isCriticalHp = hp > 0 && hpRatio <= 0.35;

  useEffect(() => {
    if (damagePulseId === 0) {
      return;
    }
    pulseAnim.setValue(1);
    Animated.timing(pulseAnim, {
      toValue: 0,
      duration: 420,
      useNativeDriver: true,
    }).start();
  }, [damagePulseId, pulseAnim]);

  useEffect(() => {
    if (!isCriticalHp) {
      lowHpAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lowHpAnim, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.timing(lowHpAnim, {
          toValue: 0.35,
          duration: 550,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isCriticalHp, lowHpAnim]);

  const criticalIntensity = isCriticalHp ? (0.35 - hpRatio) / 0.35 : 0;

  const pulseBorderOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isCriticalHp ? 0.95 : 0.8],
  });

  const tunnelVisionOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isCriticalHp ? 0.56 : 0.38],
  });

  const criticalOverlayOpacity = lowHpAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.16 * criticalIntensity, 0.58 * Math.max(0.4, criticalIntensity)],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Persistent intensifying crimson border when below 35% HP */}
      {isCriticalHp && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.criticalBorder,
            { opacity: criticalOverlayOpacity },
          ]}
        />
      )}

      {/* Brief dark tunnel-vision pulse on incoming hit */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.tunnelFrame,
          { opacity: tunnelVisionOpacity },
        ]}
      />

      {/* Heavy crimson edge vignette flash on incoming DAMAGE_TAKEN */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.hitBorder,
          { opacity: pulseBorderOpacity },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  hitBorder: {
    borderWidth: 18,
    borderColor: "rgba(255, 20, 42, 0.72)",
    backgroundColor: "rgba(180, 0, 18, 0.14)",
  },
  criticalBorder: {
    borderWidth: 24,
    borderColor: "rgba(255, 16, 36, 0.85)",
    backgroundColor: "rgba(110, 0, 10, 0.16)",
  },
  tunnelFrame: {
    borderWidth: 42,
    borderColor: "rgba(5, 0, 2, 0.88)",
  },
});
