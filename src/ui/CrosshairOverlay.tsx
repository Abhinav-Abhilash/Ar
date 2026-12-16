import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import type { RecoilState } from "../game-core/combatEngine";
import type { HitZone, RangeBand } from "../game-core/weapons";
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
  readonly rangeBand: RangeBand | null;
}

export interface HitMarkerState {
  readonly id: number;
  readonly zone: HitZone;
}

interface CrosshairOverlayProps {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly isAiming: boolean;
  readonly recoil: RecoilState;
  readonly hitConeRadius: number;
  readonly hideBaseCrosshair: boolean;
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
      duration: 640,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -38],
  });
  const opacity = anim.interpolate({
    inputRange: [0, 0.14, 0.76, 1],
    outputRange: [0, 1, 1, 0],
  });
  const scale = anim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.8, 1.12, 0.96],
  });

  const isHeadshot = popup.zone === "HEADSHOT";
  const color = isHeadshot ? TACTICAL_COLORS.coral : TACTICAL_COLORS.white;
  const rangeLabel = popup.rangeBand ? popup.rangeBand.toUpperCase() : "";

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.popupContainer,
        {
          left: popup.x - 48,
          top: popup.y - 48,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={[styles.popupDamage, { color }]}>{popup.damage}</Text>
      <View style={styles.popupMetaRow}>
        {rangeLabel !== "" && (
          <Text style={styles.popupRange}>{rangeLabel}</Text>
        )}
        {popup.burstTotal > popup.damage && (
          <Text style={styles.popupBurst}>×{popup.burstTotal}</Text>
        )}
      </View>
    </Animated.View>
  );
};

export const CrosshairOverlay: React.FC<CrosshairOverlayProps> = ({
  viewportWidth,
  viewportHeight,
  isAiming,
  recoil,
  hitConeRadius,
  hideBaseCrosshair,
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
      duration: 130,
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

  const rx = viewportWidth * 0.5 + recoil.offsetX;
  const ry = viewportHeight * 0.5 - recoil.offsetY;

  const bloomScale = 1 + recoil.bloom * 0.45;
  const reticleScale = adsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1 * bloomScale, 0.58 * bloomScale],
  });

  const hitMarkerColor =
    hitMarker?.zone === "HEADSHOT"
      ? TACTICAL_COLORS.coral
      : TACTICAL_COLORS.teal;

  const isWideShotgunCone = hitConeRadius >= 24;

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
                  {person.slotId.toUpperCase()}{" "}
                  {Math.round(person.confidence * 100)}%
                </Text>
              </View>
            </View>
          );
        })}

      {/* Stylized Recoiled Crosshair */}
      {!hideBaseCrosshair && (
        <Animated.View
          style={[
            styles.crosshairAnchor,
            {
              left: rx - 20,
              top: ry - 20,
              transform: [{ scale: reticleScale }],
            },
          ]}
        >
          {isWideShotgunCone ? (
            <View
              style={[
                styles.shotgunRing,
                {
                  width: Math.min(84, hitConeRadius * 1.4),
                  height: Math.min(84, hitConeRadius * 1.4),
                  borderRadius: Math.min(42, hitConeRadius * 0.7),
                },
              ]}
            />
          ) : (
            <>
              <View style={[styles.tick, styles.tickTop]} />
              <View style={[styles.tick, styles.tickBottom]} />
              <View style={[styles.tick, styles.tickLeft]} />
              <View style={[styles.tick, styles.tickRight]} />
            </>
          )}
          <View
            style={[
              styles.centerDot,
              isAiming && { backgroundColor: TACTICAL_COLORS.coral },
            ]}
          />
        </Animated.View>
      )}

      {/* Animated Geometric X Hit-Marker Flash */}
      {hitMarker && (
        <Animated.View
          style={[
            styles.hitMarkerAnchor,
            {
              left: rx - 15,
              top: ry - 15,
              opacity: hitAnim,
              transform: [
                {
                  scale: hitAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.85, 1.2],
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

      {/* Floating Damage + Range Tag + Burst Readout */}
      {damagePopups.map((popup) => (
        <DamagePopupItem key={popup.id} popup={popup} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  crosshairAnchor: {
    position: "absolute",
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  tick: {
    position: "absolute",
    backgroundColor: TACTICAL_COLORS.teal,
  },
  tickTop: {
    width: 2,
    height: 8,
    top: 2,
  },
  tickBottom: {
    width: 2,
    height: 8,
    bottom: 2,
  },
  tickLeft: {
    width: 8,
    height: 2,
    left: 2,
  },
  tickRight: {
    width: 8,
    height: 2,
    right: 2,
  },
  shotgunRing: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(45, 212, 191, 0.72)",
  },
  centerDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: TACTICAL_COLORS.white,
  },
  hitMarkerAnchor: {
    position: "absolute",
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  hitSlash: {
    position: "absolute",
    width: 22,
    height: 2.5,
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
    width: 96,
    alignItems: "center",
  },
  popupDamage: {
    fontFamily: MONO_FONT,
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: 0.6,
    textShadowColor: "rgba(0, 0, 0, 0.95)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  popupMetaRow: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  popupRange: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "800",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 0.9,
  },
  popupBurst: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.7,
  },
  debugBox: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: "rgba(45, 212, 191, 0.06)",
  },
  debugHeadLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: TACTICAL_COLORS.coral,
  },
  debugLabelPill: {
    position: "absolute",
    top: -18,
    left: 0,
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  debugLabelText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.teal,
    letterSpacing: 0.5,
  },
});
