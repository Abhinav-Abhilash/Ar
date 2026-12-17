import React from "react";
import Svg, { Circle } from "react-native-svg";
import type { CrosshairRenderProps } from "./types";

export const PinpointDot: React.FC<CrosshairRenderProps> = ({
  color,
  bloom,
  isAiming,
  size = 64,
}) => {
  const b = Math.min(Math.max(bloom, 0), 2.4);
  const c = 32;
  const ringR = (isAiming ? 6 : 8) + b * 5;
  const ringOpacity = Math.min(0.22 + b * 0.35, 0.85);

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {/* Subtle dynamic bloom halo */}
      <Circle
        cx={c}
        cy={c}
        r={ringR}
        fill="none"
        stroke={color}
        strokeOpacity={ringOpacity}
        strokeWidth={1.2}
      />
      {/* High-contrast center dot */}
      <Circle
        cx={c}
        cy={c}
        r={2.8}
        fill={color}
        stroke="#050505"
        strokeOpacity={0.9}
        strokeWidth={1.8}
      />
    </Svg>
  );
};
