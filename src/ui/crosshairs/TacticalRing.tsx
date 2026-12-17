import React from "react";
import Svg, { Circle } from "react-native-svg";
import type { CrosshairRenderProps } from "./types";

export const TacticalRing: React.FC<CrosshairRenderProps> = ({
  color,
  bloom,
  isAiming,
  isWideCone,
  size = 64,
}) => {
  const b = Math.min(Math.max(bloom, 0), 2.4);
  const c = 32;
  const baseR = isWideCone ? 14 : isAiming ? 7.5 : 10.5;
  const r = Math.min(baseR + b * 4.5, 27);

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke="#050505"
        strokeOpacity={0.8}
        strokeWidth={3.4}
      />
      <Circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
      />
      <Circle
        cx={c}
        cy={c}
        r={1.8}
        fill={color}
        stroke="#050505"
        strokeWidth={1.2}
      />
    </Svg>
  );
};
