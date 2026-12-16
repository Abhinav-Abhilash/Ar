import React from "react";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";
import type { ShieldId, WeaponId } from "../game-core/weapons";
import { TACTICAL_COLORS } from "./tacticalTheme";

interface WeaponIconProps {
  readonly weaponId: WeaponId;
  readonly width?: number;
  readonly height?: number;
  readonly color?: string;
  readonly accentColor?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({
  weaponId,
  width = 88,
  height = 32,
  color = TACTICAL_COLORS.textPrimary,
  accentColor = TACTICAL_COLORS.teal,
}) => {
  switch (weaponId) {
    case "glock18":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M28 11h58v10H54l-6 14h-12l5-14H28V11z" fill={color} />
          <Rect x="36" y="34" width="9" height="7" fill={accentColor} />
          <Rect x="44" y="8" width="12" height="3" fill={accentColor} />
        </Svg>
      );
    case "desertEagle":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M20 10h74l4 5-6 6H56l-9 17H32l6-17H20V10z" fill={color} />
          <Path d="M62 17h28l-4 5H62v-5z" fill={accentColor} />
        </Svg>
      );
    case "usps":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M16 12h42v9H38l-6 15H20l5-15H16v-9z" fill={color} />
          <Rect x="58" y="13" width="46" height="7" rx="2" fill={color} />
          <Rect x="94" y="13" width="4" height="7" fill={accentColor} />
        </Svg>
      );
    case "p90":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path
            d="M14 14h74l12 7v5H76l-6 9H54l4-9H38l-5 9H16l4-13-6-8z"
            fill={color}
          />
          <Rect x="32" y="10" width="46" height="4" fill={accentColor} />
          <Rect x="48" y="5" width="16" height="5" fill={color} />
        </Svg>
      );
    case "mp5sd":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M12 14h48v9H40l-5 13H24l4-13H12v-9z" fill={color} />
          <Rect x="60" y="14" width="44" height="9" rx="2" fill={color} />
          <Path d="M54 23h9l5 16h-9l-5-16z" fill={accentColor} />
          <Rect x="34" y="8" width="14" height="5" fill={color} />
        </Svg>
      );
    case "spas12":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Rect x="10" y="12" width="40" height="4" fill={accentColor} />
          <Path d="M12 16h94v6H56l-10 13H34l6-13H12v-6z" fill={color} />
          <Rect x="62" y="21" width="24" height="6" fill={accentColor} />
        </Svg>
      );
    case "aa12":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M12 13h82v10H50l-6 13H32l5-13H12V13z" fill={color} />
          <Rect x="94" y="15" width="14" height="5" fill={color} />
          <Circle cx="64" cy="31" r="10" fill={color} />
          <Circle cx="64" cy="31" r="5" fill={accentColor} />
        </Svg>
      );
    case "famas":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M10 15h88v8H62l-5 12H46l4-12H34l-4 13H18l4-13H10v-8z" fill={color} />
          <Path d="M30 9h44v6H68v-3H36v3h-6V9z" fill={color} />
          <Rect x="44" y="4" width="20" height="5" fill={accentColor} />
          <Rect x="98" y="17" width="14" height="4" fill={color} />
        </Svg>
      );
    case "m4a1s":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M8 15h62v8H54l-4 12H40l3-12H30l-4 12H14l4-12H8v-8z" fill={color} />
          <Path d="M52 23h10l2 14H54l-2-14z" fill={color} />
          <Rect x="70" y="16" width="42" height="5" rx="1" fill={color} />
          <Rect x="100" y="16" width="4" height="5" fill={accentColor} />
          <Rect x="42" y="9" width="14" height="5" fill={accentColor} />
        </Svg>
      );
    case "ak47":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M8 17l20-3h58v7H50l-5 13H34l4-12-30 3v-8z" fill={color} />
          <Path d="M54 21h9l7 17h-10l-6-17z" fill={accentColor} />
          <Rect x="86" y="16" width="26" height="4" fill={color} />
          <Rect x="42" y="9" width="12" height="4" fill={accentColor} />
        </Svg>
      );
    case "kar98k":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M6 21l30-4h48v4H46l-10 8H8l-2-8z" fill={color} />
          <Rect x="84" y="16" width="32" height="3" fill={color} />
          <Rect x="40" y="10" width="28" height="5" rx="1" fill={accentColor} />
          <Circle cx="46" cy="20" r="3" fill={accentColor} />
        </Svg>
      );
    case "awm":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M6 17h64v6H42l-7 11H24l5-11H16l-6 6H6V17z" fill={accentColor} />
          <Rect x="70" y="16" width="38" height="4" fill={color} />
          <Rect x="106" y="14" width="8" height="8" fill={color} />
          <Rect x="34" y="9" width="34" height="6" rx="1" fill={color} />
        </Svg>
      );
    case "m249":
      return (
        <Svg width={width} height={height} viewBox="0 0 120 44">
          <Path d="M8 14h84v9H50l-5 13H34l4-13H8v-9z" fill={color} />
          <Rect x="92" y="16" width="20" height="4" fill={color} />
          <Rect x="52" y="23" width="24" height="15" rx="1" fill={color} />
          <Rect x="56" y="21" width="16" height="4" fill={accentColor} />
          <Rect x="42" y="8" width="16" height="5" fill={accentColor} />
        </Svg>
      );
  }
};

export const ShieldIcon: React.FC<{
  readonly shieldId: ShieldId;
  readonly size?: number;
  readonly color?: string;
  readonly accentColor?: string;
}> = ({
  shieldId,
  size = 34,
  color = TACTICAL_COLORS.textPrimary,
  accentColor = TACTICAL_COLORS.teal,
}) => {
  if (shieldId === "lightShield") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Polygon
          points="24,5 40,12 37,30 24,43 11,30 8,12"
          fill="none"
          stroke={color}
          strokeWidth="3"
        />
        <Polygon points="24,13 33,17 31,28 24,35 17,28 15,17" fill={accentColor} />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Polygon
        points="24,4 42,11 39,31 24,44 9,31 6,11"
        fill={color}
      />
      <Polygon points="24,10 36,15 34,29 24,38 14,29 12,15" fill={accentColor} />
      <Path d="M24 14v20" stroke="#0B1016" strokeWidth="3" />
    </Svg>
  );
};
