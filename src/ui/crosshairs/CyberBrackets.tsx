import React from "react";
import Svg, { Circle, G, Path } from "react-native-svg";
import type { CrosshairRenderProps } from "./types";

export const CyberBrackets: React.FC<CrosshairRenderProps> = ({
  color,
  bloom,
  isAiming,
  size = 64,
}) => {
  const b = Math.min(Math.max(bloom, 0), 2.4);
  const c = 32;
  const spread = Math.min((isAiming ? 7.5 : 10.5) + b * 4.5, 23);
  const halfH = isAiming ? 7 : 9;
  const lip = 3.5;

  const leftBracket = `M ${c - spread + lip} ${c - halfH} L ${c - spread} ${c - halfH} L ${c - spread} ${c + halfH} L ${c - spread + lip} ${c + halfH}`;
  const rightBracket = `M ${c + spread - lip} ${c - halfH} L ${c + spread} ${c - halfH} L ${c + spread} ${c + halfH} L ${c + spread - lip} ${c + halfH}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <G stroke="#050505" strokeOpacity={0.85} strokeWidth={3.6} strokeLinejoin="miter" fill="none">
        <Path d={leftBracket} />
        <Path d={rightBracket} />
      </G>
      <G stroke={color} strokeWidth={1.8} strokeLinejoin="miter" fill="none">
        <Path d={leftBracket} />
        <Path d={rightBracket} />
      </G>
      <Circle
        cx={c}
        cy={c}
        r={2}
        fill={color}
        stroke="#050505"
        strokeWidth={1.3}
      />
    </Svg>
  );
};
