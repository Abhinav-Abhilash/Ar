import React, { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Line, Mask, Path, Rect } from "react-native-svg";
import { isFullScreenScope, ScopeType } from "../game-core/weapons";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";

interface ScopeOverlayProps {
  readonly visible: boolean;
  readonly scopeType: ScopeType;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly reticleX: number;
  readonly reticleY: number;
}

export const ScopeOverlay: React.FC<ScopeOverlayProps> = ({
  visible,
  scopeType,
  viewportWidth,
  viewportHeight,
  reticleX,
  reticleY,
}) => {
  const [swayAnim] = useState(() => new Animated.Value(0));
  const fullSniper = isFullScreenScope(scopeType);
  const isAcog = scopeType === "acog_2x";

  useEffect(() => {
    if (!visible || !fullSniper) {
      swayAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(swayAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(swayAnim, {
          toValue: -1,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [fullSniper, swayAnim, visible]);

  if (!visible) {
    return null;
  }

  if (fullSniper) {
    const scopeRadius = Math.min(viewportWidth, viewportHeight) * 0.42;
    const is4x = scopeType === "scope_4x";
    const accent = is4x ? TACTICAL_COLORS.teal : TACTICAL_COLORS.amber;

    const swayX = swayAnim.interpolate({
      inputRange: [-1, 1],
      outputRange: [-3, 3],
    });
    const swayY = swayAnim.interpolate({
      inputRange: [-1, 1],
      outputRange: [2, -2],
    });

    return (
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ translateX: swayX }, { translateY: swayY }] },
        ]}
      >
        <Svg width={viewportWidth} height={viewportHeight}>
          <Defs>
            <Mask id="sniperMask">
              <Rect width={viewportWidth} height={viewportHeight} fill="#FFFFFF" />
              <Circle cx={reticleX} cy={reticleY} r={scopeRadius} fill="#000000" />
            </Mask>
          </Defs>

          {/* Outer dark scope bezel */}
          <Rect
            width={viewportWidth}
            height={viewportHeight}
            fill="rgba(7, 11, 16, 0.94)"
            mask="url(#sniperMask)"
          />

          {/* Scope optic ring */}
          <Circle
            cx={reticleX}
            cy={reticleY}
            r={scopeRadius}
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
          />
          <Circle
            cx={reticleX}
            cy={reticleY}
            r={scopeRadius - 8}
            fill="none"
            stroke="rgba(226, 232, 240, 0.25)"
            strokeWidth="1"
          />

          {/* Mil-dot crosshairs */}
          <Line
            x1={reticleX - scopeRadius}
            y1={reticleY}
            x2={reticleX - 10}
            y2={reticleY}
            stroke="rgba(226, 232, 240, 0.78)"
            strokeWidth="1.5"
          />
          <Line
            x1={reticleX + 10}
            y1={reticleY}
            x2={reticleX + scopeRadius}
            y2={reticleY}
            stroke="rgba(226, 232, 240, 0.78)"
            strokeWidth="1.5"
          />
          <Line
            x1={reticleX}
            y1={reticleY - scopeRadius}
            x2={reticleX}
            y2={reticleY - 10}
            stroke="rgba(226, 232, 240, 0.78)"
            strokeWidth="1.5"
          />
          <Line
            x1={reticleX}
            y1={reticleY + 10}
            x2={reticleX}
            y2={reticleY + scopeRadius}
            stroke="rgba(226, 232, 240, 0.78)"
            strokeWidth="1.5"
          />

          {/* Glowing rangefinder ticks */}
          {[-2, -1, 1, 2].map((step) => (
            <Line
              key={`hx-${step}`}
              x1={reticleX + step * 26}
              y1={reticleY - 5}
              x2={reticleX + step * 26}
              y2={reticleY + 5}
              stroke={accent}
              strokeWidth="1.6"
            />
          ))}
          {[1, 2, 3].map((step) => (
            <Line
              key={`vy-${step}`}
              x1={reticleX - (step === 2 ? 12 : 7)}
              y1={reticleY + step * 24}
              x2={reticleX + (step === 2 ? 12 : 7)}
              y2={reticleY + step * 24}
              stroke={accent}
              strokeWidth="1.6"
            />
          ))}

          {/* Center illuminated dot */}
          <Circle cx={reticleX} cy={reticleY} r="3" fill={TACTICAL_COLORS.coral} />
        </Svg>

        <View
          style={[
            styles.zoomPill,
            {
              left: reticleX + scopeRadius - 56,
              top: reticleY - scopeRadius + 10,
              borderColor: accent,
            },
          ]}
        >
          <Text style={[styles.zoomText, { color: accent }]}>
            {is4x ? "4.0X BALLISTIC" : "2.5X MARKSMAN"}
          </Text>
        </View>
      </Animated.View>
    );
  }

  if (isAcog) {
    const acogRadius = Math.min(viewportWidth, viewportHeight) * 0.25;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={viewportWidth} height={viewportHeight}>
          <Defs>
            <Mask id="acogMask">
              <Rect width={viewportWidth} height={viewportHeight} fill="#FFFFFF" />
              <Circle cx={reticleX} cy={reticleY} r={acogRadius} fill="#000000" />
            </Mask>
          </Defs>
          <Rect
            width={viewportWidth}
            height={viewportHeight}
            fill="rgba(11, 16, 22, 0.45)"
            mask="url(#acogMask)"
          />
          <Circle
            cx={reticleX}
            cy={reticleY}
            r={acogRadius}
            fill="none"
            stroke={TACTICAL_COLORS.teal}
            strokeWidth="2.5"
          />
          {/* Glowing Teal Chevron Reticle */}
          <Path
            d={`M ${reticleX - 10} ${reticleY + 8} L ${reticleX} ${reticleY - 2} L ${reticleX + 10} ${reticleY + 8}`}
            fill="none"
            stroke={TACTICAL_COLORS.teal}
            strokeWidth="2.5"
          />
          <Line
            x1={reticleX}
            y1={reticleY + 12}
            x2={reticleX}
            y2={reticleY + 42}
            stroke="rgba(226, 232, 240, 0.72)"
            strokeWidth="1.4"
          />
        </Svg>
      </View>
    );
  }

  // Stylized optic rings for holo / reflex / ghost-ring / micro-dot sights
  const isRingSight =
    scopeType === "square_holo" ||
    scopeType === "wide_holo" ||
    scopeType === "ghost_ring" ||
    scopeType === "red_dot_holo" ||
    scopeType === "raised_red_dot";

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={viewportWidth} height={viewportHeight}>
        {isRingSight && (
          <Circle
            cx={reticleX}
            cy={reticleY}
            r={16}
            fill="none"
            stroke="rgba(45, 212, 191, 0.65)"
            strokeWidth="1.5"
          />
        )}
        <Circle
          cx={reticleX}
          cy={reticleY}
          r={2.6}
          fill={TACTICAL_COLORS.coral}
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  zoomPill: {
    position: "absolute",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
  },
  zoomText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.0,
  },
});
