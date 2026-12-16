import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import type { HitZone } from "../game-core/weapons";
import { HEADSHOT_ZONE_RATIO } from "../vision/hitCheck";
import type { TrackedPerson } from "../vision/PersonTracker";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

export interface DamagePopup {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly damage: number;
  readonly burstTotal: number;
  readonly zone: HitZone;
}

export interface HitMarkerState {
  readonly id: number;
  readonly zone: HitZone;
}

interface CrosshairOverlayProps {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly isAiming: boolean;
  readonly hitMarker: HitMarkerState | null;
  readonly damagePopups: readonly DamagePopup[];
  readonly showDebugBoxes: boolean;
  readonly trackedPeople: readonly TrackedPerson[];
}

const DamagePopupItem: React.FC<{ popup: DamagePopup }> = ({ popup }) => {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 620,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -34],
  });
  const opacity = anim.interpolate({
    inputRange: [0, 0.15, 0.75, 1],
    outputRange: [0, 1, 1, 0],
  });
  const scale = anim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.82, 1.08, 0.96],
  });

  const isHeadshot = popup.zone === "HEADSHOT";
  const color = isHeadshot ? TACTICAL_COLORS.crimson : TACTICAL_COLORS.white;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.popupContainer,
        {
          left: popup.x - 42,
          top: popup.y - 42,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={[styles.popupDamage, { color }]}>{popup.damage}</Text>
      {popup.burstTotal > popup.damage && (
        <Text style={styles.popupBurst}>BURST {popup.burstTotal}</Text>
      )}
    </Animated.View>
  );
};

export const CrosshairOverlay: React.FC<CrosshairOverlayProps> = ({
  viewportWidth,
  viewportHeight,
  isAiming,
  hitMarker,
  damagePopups,
  showDebugBoxes,
  trackedPeople,
}) => {
  const [adsAnim] = useState(() => new Animated.Value(isAiming ? 1 : 0));
  const [hitAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(adsAnim, {
      toValue: isAiming ? 1 : 0,
      duration: 140,
      useNativeDriver: true,
    }).start();
  }, [adsAnim, isAiming]);

  useEffect(() => {
    if (!hitMarker) {
      return;
    }
    hitAnim.setValue(1);
    Animated.timing(hitAnim, {
      toValue: 0,
      duration: 210,
      useNativeDriver: true,
    }).start();
  }, [hitAnim, hitMarker]);

  const cx = viewportWidth * 0.5;
  const cy = viewportHeight * 0.5;

  const reticleScale = adsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.56],
  });

  const hitMarkerColor =
    hitMarker?.zone === "HEADSHOT"
      ? TACTICAL_COLORS.crimson
      : TACTICAL_COLORS.white;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Optional field-calibration YOLO bounding boxes + headshot zone line */}
      {showDebugBoxes &&
        trackedPeople.map((person) => {
          const { x, y, width, height } = person.screenBoundingBox;
          const headLineY = height * HEADSHOT_ZONE_RATIO;
          return (
            <View
              key={person.slotId}
              style={[
                styles.debugBox,
                {
                  left: x,
                  top: y,
                  width,
                  height,
                },
              ]}
            >
              <View style={[styles.debugHeadLine, { top: headLineY }]} />
              <View style={styles.debugLabelPill}>
                <Text style={styles.debugLabelText}>
                  {person.slotId.toUpperCase()} {Math.round(person.confidence * 100)}%
                </Text>
              </View>
            </View>
          );
        })}

      {/* Center Minimalist Crosshair */}
      <Animated.View
        style={[
          styles.crosshairAnchor,
          {
            left: cx - 18,
            top: cy - 18,
            transform: [{ scale: reticleScale }],
          },
        ]}
      >
        <View style={[styles.tick, styles.tickTop]} />
        <View style={[styles.tick, styles.tickBottom]} />
        <View style={[styles.tick, styles.tickLeft]} />
        <View style={[styles.tick, styles.tickRight]} />
        <View
          style={[
            styles.centerDot,
            isAiming && { backgroundColor: TACTICAL_COLORS.crimson },
          ]}
        />
      </Animated.View>

      {/* Crisp X Hit-Marker Flash */}
      {hitMarker && (
        <Animated.View
          style={[
            styles.hitMarkerAnchor,
            {
              left: cx - 14,
              top: cy - 14,
              opacity: hitAnim,
              transform: [
                {
                  scale: hitAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.85, 1.15],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.hitSlash,
              styles.hitSlashA,
              { backgroundColor: hitMarkerColor },
            ]}
          />
          <View
            style={[
              styles.hitSlash,
              styles.hitSlashB,
              { backgroundColor: hitMarkerColor },
            ]}
          />
        </Animated.View>
      )}

      {/* Floating Damage & Cumulative Burst Popups */}
      {damagePopups.map((popup) => (
        <DamagePopupItem key={popup.id} popup={popup} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  crosshairAnchor: {
    position: "absolute",
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  tick: {
    position: "absolute",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
  },
  tickTop: {
    width: 1.5,
    height: 7,
    top: 2,
  },
  tickBottom: {
    width: 1.5,
    height: 7,
    bottom: 2,
  },
  tickLeft: {
    width: 7,
    height: 1.5,
    left: 2,
  },
  tickRight: {
    width: 7,
    height: 1.5,
    right: 2,
  },
  centerDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: TACTICAL_COLORS.white,
  },
  hitMarkerAnchor: {
    position: "absolute",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  hitSlash: {
    position: "absolute",
    width: 20,
    height: 2,
    borderRadius: 1,
  },
  hitSlashA: {
    transform: [{ rotate: "45deg" }],
  },
  hitSlashB: {
    transform: [{ rotate: "-45deg" }],
  },
  popupContainer: {
    position: "absolute",
    width: 84,
    alignItems: "center",
  },
  popupDamage: {
    fontFamily: MONO_FONT,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.6,
    textShadowColor: "rgba(0, 0, 0, 0.95)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  popupBurst: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "600",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.8,
  },
  debugBox: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(43, 227, 138, 0.85)",
    backgroundColor: "rgba(43, 227, 138, 0.05)",
  },
  debugHeadLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: TACTICAL_COLORS.crimson,
  },
  debugLabelPill: {
    position: "absolute",
    top: -18,
    left: 0,
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: "rgba(43, 227, 138, 0.7)",
  },
  debugLabelText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.emerald,
    letterSpacing: 0.5,
  },
});
