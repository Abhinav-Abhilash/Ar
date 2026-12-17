import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Ellipse, Line, Polygon, Rect } from "react-native-svg";
import type { OffScreenDroneIndicator } from "../ar-scene/DroneEntities";
import type { RecoilState } from "../game-core/combatEngine";
import type { HitZone, RangeBand } from "../game-core/weapons";
import { getAnatomicalShapes } from "../vision/hitCheck";
import type { TargetPosture, TrackedPerson } from "../vision/PersonTracker";
import {
  DEFAULT_CROSSHAIR_COLOR,
  DEFAULT_CROSSHAIR_ID,
  getCrosshairPreset,
  type CrosshairId,
} from "./crosshairs";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

export interface DamagePopup {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly damage: number;
  readonly burstTotal: number;
  readonly zone: HitZone;
  readonly rangeBand: RangeBand | null;
  readonly blockedByCover?: boolean;
  readonly whiffDebug?: boolean;
}

export interface HitMarkerState {
  readonly id: number;
  readonly zone: HitZone;
}

export interface DebugDepthReadout {
  readonly crosshairDepthMeters: number | null;
  readonly targetMedianDepthMeters: number | null;
  readonly blocked: boolean;
}

interface CrosshairOverlayProps {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly isAiming: boolean;
  readonly recoil: RecoilState;
  readonly movementBloom: number;
  readonly shooterSpeedMps: number;
  readonly hitConeRadius: number;
  readonly crosshairId?: CrosshairId;
  readonly crosshairColor?: string;
  readonly hideBaseCrosshair: boolean;
  readonly showReloadAlert: boolean;
  readonly hitMarker: HitMarkerState | null;
  readonly damagePopups: readonly DamagePopup[];
  readonly showDebugBoxes: boolean;
  readonly trackedPeople: readonly TrackedPerson[];
  readonly debugDepthReadout: DebugDepthReadout | null;
  readonly offScreenIndicators: readonly OffScreenDroneIndicator[];
}

function formatPostureLabel(posture: TargetPosture): string {
  switch (posture) {
    case "upright":
      return "UPRIGHT";
    case "crouched_or_curled":
      return "CROUCHED";
    case "prone_horizontal":
      return "PRONE";
    case "partial":
      return "PARTIAL";
  }
}

function formatZoneTag(zone: HitZone): string {
  switch (zone) {
    case "HEADSHOT":
      return "HEAD";
    case "BODY":
      return "BODY";
    case "LIMB":
      return "LIMB";
    case "GRAZE":
      return "GRAZE";
  }
}

function getZoneColor(zone: HitZone): string {
  switch (zone) {
    case "HEADSHOT":
      return TACTICAL_COLORS.coral;
    case "GRAZE":
      return TACTICAL_COLORS.amber;
    case "LIMB":
      return "#CBD5E1";
    default:
      return TACTICAL_COLORS.white;
  }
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

  if (popup.blockedByCover) {
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.popupContainer,
          {
            left: popup.x - 48,
            top: popup.y - 44,
            opacity,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        <View style={styles.blockedPill}>
          <Text style={styles.blockedText}>BLOCKED</Text>
        </View>
        <Text style={styles.blockedSub}>COVER HIT</Text>
      </Animated.View>
    );
  }

  if (popup.whiffDebug) {
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.popupContainer,
          {
            left: popup.x - 48,
            top: popup.y - 40,
            opacity,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        <View style={styles.whiffPill}>
          <Text style={styles.whiffText}>WHIFF</Text>
        </View>
        <Text style={styles.blockedSub}>LEAD TARGET</Text>
      </Animated.View>
    );
  }

  const color = getZoneColor(popup.zone);
  const zoneTag = formatZoneTag(popup.zone);
  const rangeLabel = popup.rangeBand ? popup.rangeBand.toUpperCase() : "";

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.popupContainer,
        {
          left: popup.x - 48,
          top: popup.y - 50,
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={[styles.popupDamage, { color }]}>{popup.damage}</Text>
      <View style={styles.popupMetaRow}>
        <Text style={[styles.popupZone, { color }]}>{zoneTag}</Text>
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

function formatDepthPair(readout: DebugDepthReadout): string {
  const ch =
    readout.crosshairDepthMeters !== null
      ? `${readout.crosshairDepthMeters.toFixed(1)}m`
      : "—";
  const tgt =
    readout.targetMedianDepthMeters !== null
      ? `${readout.targetMedianDepthMeters.toFixed(1)}m`
      : "—";
  return `${ch} vs ${tgt} — ${readout.blocked ? "BLOCKED" : "CLEAR"}`;
}

export const CrosshairOverlay: React.FC<CrosshairOverlayProps> = ({
  viewportWidth,
  viewportHeight,
  isAiming,
  recoil,
  movementBloom,
  shooterSpeedMps,
  hitConeRadius,
  crosshairId = DEFAULT_CROSSHAIR_ID,
  crosshairColor = DEFAULT_CROSSHAIR_COLOR,
  hideBaseCrosshair,
  showReloadAlert,
  hitMarker,
  damagePopups,
  showDebugBoxes,
  trackedPeople,
  debugDepthReadout,
  offScreenIndicators,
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

  const normalizedBloom = Math.min(
    2.4,
    recoil.bloom * 1.4 + movementBloom / 26
  );
  const { Component: ActiveCrosshair } = getCrosshairPreset(crosshairId);

  const reticleScale = adsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.88],
  });

  const hitMarkerColor =
    hitMarker?.zone === "HEADSHOT"
      ? TACTICAL_COLORS.coral
      : hitMarker?.zone === "GRAZE"
        ? TACTICAL_COLORS.amber
        : TACTICAL_COLORS.teal;

  const isWideShotgunCone = hitConeRadius >= 24;

  const indicatorRadiusX = Math.max(120, viewportWidth * 0.41);
  const indicatorRadiusY = Math.max(85, viewportHeight * 0.37);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Calibration Debug Overlay: Posture Silhouettes, Velocity Arrows, Shooter Speed + Depth */}
      {showDebugBoxes && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg
            width={viewportWidth}
            height={viewportHeight}
            style={StyleSheet.absoluteFill}
          >
            {trackedPeople.map((person) => {
              const shapes = getAnatomicalShapes(
                person.screenBoundingBox,
                person.posture,
                {
                  headBox: person.headBox,
                  torsoBox: person.torsoBox,
                  limbBoxes: person.limbBoxes,
                }
              );
              const polyPoints = shapes.torsoPolygon
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(" ");
              const box = person.screenBoundingBox;
              const cx = box.x + box.width * 0.5;
              const cy = box.y + box.height * 0.5;
              const velDx = person.vx * viewportWidth * 0.35;
              const velDy = person.vy * viewportHeight * 0.35;
              const showVel = person.speed > 0.04;

              return (
                <React.Fragment key={person.slotId}>
                  {shapes.torsoPolygon.length >= 3 && (
                    <Polygon
                      points={polyPoints}
                      fill="rgba(45, 212, 191, 0.08)"
                      stroke={TACTICAL_COLORS.teal}
                      strokeWidth={1.6}
                    />
                  )}
                  {shapes.proneBodyOval && (
                    <Ellipse
                      cx={shapes.proneBodyOval.cx}
                      cy={shapes.proneBodyOval.cy}
                      rx={shapes.proneBodyOval.rx}
                      ry={shapes.proneBodyOval.ry}
                      fill="rgba(45, 212, 191, 0.08)"
                      stroke={TACTICAL_COLORS.teal}
                      strokeWidth={1.6}
                    />
                  )}
                  {shapes.headOval && (
                    <Ellipse
                      cx={shapes.headOval.cx}
                      cy={shapes.headOval.cy}
                      rx={shapes.headOval.rx}
                      ry={shapes.headOval.ry}
                      fill="rgba(255, 70, 85, 0.14)"
                      stroke={TACTICAL_COLORS.coral}
                      strokeWidth={1.6}
                    />
                  )}
                  {shapes.limbBoxes.map((lb, idx) => (
                    <Rect
                      key={`limb-${person.slotId}-${idx}`}
                      x={lb.x}
                      y={lb.y}
                      width={lb.width}
                      height={lb.height}
                      fill="rgba(245, 158, 11, 0.1)"
                      stroke={TACTICAL_COLORS.amber}
                      strokeWidth={1.4}
                    />
                  ))}
                  {showVel && (
                    <>
                      <Line
                        x1={cx}
                        y1={cy}
                        x2={cx + velDx}
                        y2={cy + velDy}
                        stroke={
                          person.isSprinting
                            ? TACTICAL_COLORS.coral
                            : TACTICAL_COLORS.amber
                        }
                        strokeWidth={2.2}
                      />
                      <Ellipse
                        cx={cx + velDx}
                        cy={cy + velDy}
                        rx={3.5}
                        ry={3.5}
                        fill={
                          person.isSprinting
                            ? TACTICAL_COLORS.coral
                            : TACTICAL_COLORS.amber
                        }
                      />
                    </>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>

          {trackedPeople.map((person) => {
            const { x, y } = person.screenBoundingBox;
            const postureTag = formatPostureLabel(person.posture);
            return (
              <View
                key={`lbl-${person.slotId}`}
                style={[
                  styles.debugLabelPill,
                  person.isSprinting && styles.debugLabelSprint,
                  { left: x, top: Math.max(8, y - 19) },
                ]}
              >
                <Text
                  style={[
                    styles.debugLabelText,
                    person.isSprinting && { color: TACTICAL_COLORS.amber },
                  ]}
                >
                  {person.slotId.toUpperCase()} · {postureTag}
                  {person.isSprinting ? " · SPRINT" : ""}{" "}
                  {Math.round(person.confidence * 100)}%
                </Text>
              </View>
            );
          })}

          <View
            style={[
              styles.debugShooterPill,
              { left: 16, top: 62 },
            ]}
          >
            <Text style={styles.debugShooterText}>
              SHOOTER {shooterSpeedMps.toFixed(2)} m/s · BLOOM{" "}
              {Math.round(movementBloom)}px
            </Text>
          </View>

          {debugDepthReadout && (
            <View
              style={[
                styles.debugDepthPill,
                debugDepthReadout.blocked && styles.debugDepthPillBlocked,
                {
                  left: Math.max(12, Math.min(viewportWidth - 220, rx - 95)),
                  top: Math.max(48, ry + 34),
                },
              ]}
            >
              <Text
                style={[
                  styles.debugDepthText,
                  debugDepthReadout.blocked && { color: TACTICAL_COLORS.amber },
                ]}
              >
                DEPTH: {formatDepthPair(debugDepthReadout)}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Off-Screen Coral Directional Chevrons for 6DoF AR Drones */}
      {offScreenIndicators.map((ind) => {
        const cx = viewportWidth * 0.5 + Math.cos(ind.angleRad) * indicatorRadiusX;
        const cy = viewportHeight * 0.5 + Math.sin(ind.angleRad) * indicatorRadiusY;
        const rotDeg = (ind.angleRad * 180) / Math.PI;
        return (
          <View
            key={ind.id}
            style={[
              styles.chevronAnchor,
              {
                left: cx - 14,
                top: cy - 14,
                transform: [{ rotate: `${rotDeg}deg` }],
              },
            ]}
          >
            <Svg width={28} height={28} viewBox="0 0 28 28">
              <Polygon
                points="6,4 24,14 6,24 11,14"
                fill={
                  ind.isTelegraphing
                    ? TACTICAL_COLORS.amber
                    : TACTICAL_COLORS.coral
                }
                stroke="#0B1016"
                strokeWidth={1.5}
              />
            </Svg>
          </View>
        );
      })}

      {/* Dynamic Selectable 64x64 Crosshair Centered at (rx, ry) */}
      {!hideBaseCrosshair && (
        <Animated.View
          style={[
            styles.crosshairAnchor,
            {
              width: 64,
              height: 64,
              left: rx - 32,
              top: ry - 32,
              transform: [{ scale: reticleScale }],
            },
          ]}
        >
          <ActiveCrosshair
            color={crosshairColor}
            bloom={normalizedBloom}
            isAiming={isAiming}
            isWideCone={isWideShotgunCone}
            size={64}
          />
        </Animated.View>
      )}

      {/* Floating Coral-Red RELOAD Alert Beside Crosshair at Low/Zero Ammo */}
      {showReloadAlert && (
        <View
          style={[
            styles.reloadAlertPill,
            { left: rx + 26, top: ry - 11 },
          ]}
        >
          <Text style={styles.reloadAlertText}>RELOAD</Text>
        </View>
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

      {/* Floating Damage + Hit Zone Tag + Cover/Whiff Readout */}
      {damagePopups.map((popup) => (
        <DamagePopupItem key={popup.id} popup={popup} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  crosshairAnchor: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  chevronAnchor: {
    position: "absolute",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  tickVertical: {
    position: "absolute",
    width: 2,
    height: 8,
    backgroundColor: TACTICAL_COLORS.teal,
  },
  tickHorizontal: {
    position: "absolute",
    width: 8,
    height: 2,
    backgroundColor: TACTICAL_COLORS.teal,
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
  popupZone: {
    fontFamily: MONO_FONT,
    fontSize: 8.5,
    fontWeight: "900",
    letterSpacing: 0.8,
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
  blockedPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: "rgba(245, 158, 11, 0.24)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.amber,
  },
  blockedText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "900",
    color: TACTICAL_COLORS.amber,
    letterSpacing: 1.1,
  },
  whiffPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: "rgba(226, 232, 240, 0.14)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.textMuted,
  },
  whiffText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.0,
  },
  blockedSub: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    marginTop: 1,
    letterSpacing: 0.8,
  },
  debugLabelPill: {
    position: "absolute",
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  debugLabelSprint: {
    borderColor: TACTICAL_COLORS.amber,
  },
  debugLabelText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    color: TACTICAL_COLORS.teal,
    letterSpacing: 0.5,
  },
  debugShooterPill: {
    position: "absolute",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  debugShooterText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 0.8,
  },
  debugDepthPill: {
    position: "absolute",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  debugDepthPillBlocked: {
    borderColor: TACTICAL_COLORS.amber,
  },
  debugDepthText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 0.7,
  },
  reloadAlertPill: {
    position: "absolute",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: "rgba(255, 70, 85, 0.22)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.coral,
  },
  reloadAlertText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "900",
    color: TACTICAL_COLORS.coral,
    letterSpacing: 1.1,
  },
});
