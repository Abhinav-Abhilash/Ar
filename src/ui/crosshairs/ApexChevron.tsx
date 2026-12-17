import React from "react";
import Svg, { G, Line, Path } from "react-native-svg";
import type { CrosshairRenderProps } from "./types";

export const ApexChevron: React.FC<CrosshairRenderProps> = ({
  color,
  bloom,
  isAiming,
  size = 64,
}) => {
  const b = Math.min(Math.max(bloom, 0), 2.4);
  const c = 32;
  const wing = isAiming ? 5.5 : 7;
  const tickStart = (isAiming ? 8 : 10.5) + b * 4;
  const tickEnd = Math.min(tickStart + 5, 29);

  const chevronPath = `M ${c - wing} ${c + wing} L ${c} ${c} L ${c + wing} ${c + wing}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <G stroke="#050505" strokeOpacity={0.85} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="miter" fill="none">
        <Path d={chevronPath} />
        <Line x1={c - tickStart} y1={c} x2={c - tickEnd} y2={c} />
        <Line x1={c + tickStart} y1={c} x2={c + tickEnd} y2={c} />
      </G>
      <G stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="miter" fill="none">
        <Path d={chevronPath} />
        <Line x1={c - tickStart} y1={c} x2={c - tickEnd} y2={c} />
        <Line x1={c + tickStart} y1={c} x2={c + tickEnd} y2={c} />
      </G>
    </Svg>
  );
};
