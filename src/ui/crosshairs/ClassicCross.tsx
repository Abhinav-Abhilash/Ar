import React from "react";
import Svg, { G, Line } from "react-native-svg";
import type { CrosshairRenderProps } from "./types";

export const ClassicCross: React.FC<CrosshairRenderProps> = ({
  color,
  bloom,
  isAiming,
  size = 64,
}) => {
  const b = Math.min(Math.max(bloom, 0), 2.4);
  const c = 32;
  const gap = (isAiming ? 3.5 : 5.5) + b * 4.5;
  const len = isAiming ? 6.5 : 8.5;

  const lines = [
    { x1: c, y1: c - gap, x2: c, y2: c - gap - len },
    { x1: c, y1: c + gap, x2: c, y2: c + gap + len },
    { x1: c - gap, y1: c, x2: c - gap - len, y2: c },
    { x1: c + gap, y1: c, x2: c + gap + len, y2: c },
  ];

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <G stroke="#050505" strokeOpacity={0.85} strokeWidth={3.8} strokeLinecap="square">
        {lines.map((l, i) => (
          <Line key={`o-${i}`} {...l} />
        ))}
      </G>
      <G stroke={color} strokeWidth={2} strokeLinecap="square">
        {lines.map((l, i) => (
          <Line key={`i-${i}`} {...l} />
        ))}
      </G>
    </Svg>
  );
};
