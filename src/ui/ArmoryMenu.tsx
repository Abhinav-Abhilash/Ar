import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  FREE_PLAY_MODE,
  ShieldId,
  SHIELDS,
  WeaponCategory,
  WeaponId,
  WEAPONS,
} from "../game-core/weapons";
import { MONO_FONT, TACTICAL_COLORS } from "./tacticalTheme";
import { ShieldIcon, WeaponIcon } from "./WeaponIcons";

interface ArmoryMenuProps {
  readonly visible: boolean;
  readonly primaryWeaponId: WeaponId;
  readonly sidearmWeaponId: WeaponId;
  readonly equippedShieldId: ShieldId | null;
  readonly onEquipWeapon: (weaponId: WeaponId) => void;
  readonly onEquipShield: (shieldId: ShieldId | null) => void;
  readonly onDeploy: () => void;
}

type SelectionTarget =
  | { readonly kind: "weapon"; readonly id: WeaponId }
  | { readonly kind: "shield"; readonly id: ShieldId };

const SIDEARM_IDS: readonly WeaponId[] = ["glock18", "desertEagle", "usps"];
const SMG_IDS: readonly WeaponId[] = ["p90", "mp5sd"];
const SHOTGUN_IDS: readonly WeaponId[] = ["spas12", "aa12"];
const RIFLE_IDS: readonly WeaponId[] = ["famas", "m4a1s", "ak47"];
const SNIPER_IDS: readonly WeaponId[] = ["kar98k", "awm"];
const HEAVY_IDS: readonly WeaponId[] = ["m249"];
const SHIELD_IDS: readonly ShieldId[] = ["lightShield", "heavyShield"];

function formatFireMode(mode: string): string {
  switch (mode) {
    case "burst":
      return "3-RD BURST";
    case "semi":
      return "SEMI-AUTO";
    default:
      return "FULL-AUTO";
  }
}

function formatCategory(cat: WeaponCategory): string {
  return cat.toUpperCase();
}

const StatBar: React.FC<{
  readonly label: string;
  readonly valueText: string;
  readonly ratio: number;
  readonly accent?: string;
}> = ({ label, valueText, ratio, accent = TACTICAL_COLORS.teal }) => {
  const clampedPct = Math.max(4, Math.min(100, Math.round(ratio * 100)));
  return (
    <View style={styles.statRow}>
      <View style={styles.statHeader}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{valueText}</Text>
      </View>
      <View style={styles.statTrack}>
        <View
          style={[
            styles.statFill,
            { width: `${clampedPct}%`, backgroundColor: accent },
          ]}
        />
      </View>
    </View>
  );
};

export const ArmoryMenu: React.FC<ArmoryMenuProps> = ({
  visible,
  primaryWeaponId,
  sidearmWeaponId,
  equippedShieldId,
  onEquipWeapon,
  onEquipShield,
  onDeploy,
}) => {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<SelectionTarget>({
    kind: "weapon",
    id: primaryWeaponId,
  });

  const renderWeaponCard = (id: WeaponId) => {
    const spec = WEAPONS[id];
    const isEquipped = id === primaryWeaponId || id === sidearmWeaponId;
    const isSelected = selected.kind === "weapon" && selected.id === id;

    return (
      <Pressable
        key={id}
        onPress={() => setSelected({ kind: "weapon", id })}
        style={({ pressed }) => [
          styles.weaponCard,
          isEquipped && styles.cardEquipped,
          isSelected && styles.cardSelected,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.cardTopRow}>
          <Text style={styles.cardName} numberOfLines={1}>
            {spec.name.toUpperCase()}
          </Text>
          {isEquipped && (
            <View style={styles.equippedTag}>
              <Text style={styles.equippedTagText}>EQUIPPED</Text>
            </View>
          )}
        </View>

        <View style={styles.iconWrap}>
          <WeaponIcon
            weaponId={id}
            width={78}
            height={26}
            color={
              isSelected || isEquipped
                ? TACTICAL_COLORS.white
                : TACTICAL_COLORS.textPrimary
            }
            accentColor={
              isSelected || isEquipped
                ? TACTICAL_COLORS.teal
                : TACTICAL_COLORS.coral
            }
          />
        </View>

        <View style={styles.cardFooterRow}>
          <Text style={styles.cardMeta}>
            {FREE_PLAY_MODE ? "FREE" : `${spec.cost} CR`}
          </Text>
          <Text style={styles.cardMeta}>{spec.optimalRangeLabel}</Text>
        </View>
      </Pressable>
    );
  };

  const renderShieldCard = (id: ShieldId) => {
    const spec = SHIELDS[id];
    const isEquipped = equippedShieldId === id;
    const isSelected = selected.kind === "shield" && selected.id === id;

    return (
      <Pressable
        key={id}
        onPress={() => setSelected({ kind: "shield", id })}
        style={({ pressed }) => [
          styles.shieldCard,
          isEquipped && styles.cardEquipped,
          isSelected && styles.cardSelected,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.cardTopRow}>
          <Text style={styles.cardName} numberOfLines={1}>
            {spec.name.toUpperCase()}
          </Text>
          {isEquipped && (
            <View style={styles.equippedTag}>
              <Text style={styles.equippedTagText}>EQUIPPED</Text>
            </View>
          )}
        </View>

        <View style={styles.shieldIconRow}>
          <ShieldIcon shieldId={id} size={34} />
          <View>
            <Text style={styles.shieldHpBig}>+{spec.shieldHp}</Text>
            <Text style={styles.cardMeta}>ARMOR HP</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  const selectedWeapon =
    selected.kind === "weapon" ? WEAPONS[selected.id] : null;
  const selectedShield =
    selected.kind === "shield" ? SHIELDS[selected.id] : null;

  const isSelectedEquipped =
    selected.kind === "weapon"
      ? selected.id === primaryWeaponId || selected.id === sidearmWeaponId
      : selected.id === equippedShieldId;

  const handleEquipSelected = () => {
    if (selected.kind === "weapon") {
      onEquipWeapon(selected.id);
    } else {
      onEquipShield(
        equippedShieldId === selected.id ? null : selected.id
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDeploy}
    >
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: Math.max(insets.top, 10),
            paddingBottom: Math.max(insets.bottom, 10),
            paddingLeft: Math.max(insets.left, 14),
            paddingRight: Math.max(insets.right, 14),
          },
        ]}
      >
        {/* Header Bar */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.accentSlash} />
            <Text style={styles.headerTitle}>TACTICAL ARMORY</Text>
            <View style={styles.freePlayPill}>
              <Text style={styles.freePlayText}>FREE PLAY UNLOCKED</Text>
            </View>
          </View>

          <Pressable
            onPress={onDeploy}
            style={({ pressed }) => [
              styles.deployTopBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.deployTopText}>DEPLOY</Text>
          </Pressable>
        </View>

        {/* Main Split: 5-Column Loadout Grid + Right Inspector */}
        <View style={styles.bodyRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.gridColumns}
            style={styles.gridScroll}
          >
            {/* Col 1: SIDEARMS */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>SIDEARMS</Text>
              {SIDEARM_IDS.map(renderWeaponCard)}
            </View>

            {/* Col 2: SMGS + SHOTGUNS */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>SMGS</Text>
              {SMG_IDS.map(renderWeaponCard)}
              <Text style={[styles.colHeader, styles.colHeaderSub]}>SHOTGUNS</Text>
              {SHOTGUN_IDS.map(renderWeaponCard)}
            </View>

            {/* Col 3: RIFLES */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>RIFLES</Text>
              {RIFLE_IDS.map(renderWeaponCard)}
            </View>

            {/* Col 4: SNIPERS + HEAVY */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>SNIPERS</Text>
              {SNIPER_IDS.map(renderWeaponCard)}
              <Text style={[styles.colHeader, styles.colHeaderSub]}>HEAVY</Text>
              {HEAVY_IDS.map(renderWeaponCard)}
            </View>

            {/* Col 5: SHIELDS */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>SHIELDS</Text>
              {SHIELD_IDS.map(renderShieldCard)}
            </View>
          </ScrollView>

          {/* Right-Side Inspector Panel */}
          <View style={styles.inspector}>
            {selectedWeapon ? (
              <>
                <View style={styles.inspectorTop}>
                  <Text style={styles.inspectorCategory}>
                    {`${formatCategory(selectedWeapon.category)} // ${formatFireMode(
                      selectedWeapon.fireMode
                    )}`}
                  </Text>
                  <Text style={styles.inspectorName}>
                    {selectedWeapon.name.toUpperCase()}
                  </Text>

                  <View style={styles.badgesRow}>
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>
                        {selectedWeapon.scopeLabel.toUpperCase()}
                      </Text>
                    </View>
                    <View style={[styles.badgePill, styles.badgePillTeal]}>
                      <Text style={styles.badgeTextTeal}>
                        {selectedWeapon.optimalRangeLabel}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.inspectorIconBox}>
                    <WeaponIcon
                      weaponId={selectedWeapon.id}
                      width={136}
                      height={46}
                      color={TACTICAL_COLORS.white}
                      accentColor={TACTICAL_COLORS.teal}
                    />
                  </View>
                </View>

                <View style={styles.statsGroup}>
                  <StatBar
                    label="FIRE RATE"
                    valueText={`${selectedWeapon.rpm} RPM`}
                    ratio={selectedWeapon.rpm / 900}
                  />
                  <StatBar
                    label="BODY DAMAGE"
                    valueText={`${selectedWeapon.bodyDamage}`}
                    ratio={selectedWeapon.bodyDamage / 160}
                  />
                  <StatBar
                    label="HEADSHOT"
                    valueText={`${selectedWeapon.headshotDamage}`}
                    ratio={selectedWeapon.headshotDamage / 260}
                    accent={TACTICAL_COLORS.coral}
                  />
                  <StatBar
                    label="RECOIL CONTROL"
                    valueText={`${Math.max(
                      10,
                      Math.round(
                        100 -
                          (selectedWeapon.recoilKickY * 1.7 +
                            selectedWeapon.recoilSpreadX * 1.4)
                      )
                    )}%`}
                    ratio={Math.max(
                      0.1,
                      1 -
                        (selectedWeapon.recoilKickY * 1.7 +
                          selectedWeapon.recoilSpreadX * 1.4) /
                          100
                    )}
                  />

                  <View style={styles.rangeRow}>
                    <Text style={styles.statLabel}>RANGE PROFILE</Text>
                    <View style={styles.rangeMiniBars}>
                      {(["close", "mid", "long"] as const).map((band) => {
                        const mult = selectedWeapon.rangeMultipliers[band];
                        return (
                          <View key={band} style={styles.rangeMiniCol}>
                            <View style={styles.rangeMiniTrack}>
                              <View
                                style={[
                                  styles.rangeMiniFill,
                                  {
                                    width: `${Math.min(
                                      100,
                                      Math.round(mult * 92)
                                    )}%`,
                                  },
                                ]}
                              />
                            </View>
                            <Text style={styles.rangeMiniText}>
                              {band.toUpperCase()} {Math.round(mult * 100)}%
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </View>
              </>
            ) : selectedShield ? (
              <View style={styles.inspectorTop}>
                <Text style={styles.inspectorCategory}>ARMOR // SHIELD</Text>
                <Text style={styles.inspectorName}>
                  {selectedShield.name.toUpperCase()}
                </Text>
                <View style={styles.inspectorIconBox}>
                  <ShieldIcon shieldId={selectedShield.id} size={56} />
                </View>
                <StatBar
                  label="SHIELD CAPACITY"
                  valueText={`+${selectedShield.shieldHp} HP`}
                  ratio={selectedShield.shieldHp / 100}
                />
                <StatBar
                  label="ABSORPTION"
                  valueText="66%"
                  ratio={0.66}
                />
                <Text style={styles.shieldDesc}>
                  {selectedShield.description}
                </Text>
              </View>
            ) : null}

            <View style={styles.inspectorActions}>
              <Pressable
                onPress={handleEquipSelected}
                style={({ pressed }) => [
                  styles.equipBtn,
                  isSelectedEquipped && styles.equipBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.equipBtnText,
                    isSelectedEquipped && styles.equipBtnTextActive,
                  ]}
                >
                  {selected.kind === "shield" && isSelectedEquipped
                    ? "UNEQUIP"
                    : isSelectedEquipped
                      ? "EQUIPPED"
                      : "EQUIP"}
                </Text>
              </Pressable>

              <Pressable
                onPress={onDeploy}
                style={({ pressed }) => [
                  styles.deployBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.deployBtnText}>DEPLOY</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(7, 11, 16, 0.92)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  accentSlash: {
    width: 4,
    height: 18,
    backgroundColor: TACTICAL_COLORS.coral,
    transform: [{ skewX: "-14deg" }],
  },
  headerTitle: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.8,
  },
  freePlayPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.tealGlow,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  freePlayText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "700",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.0,
  },
  deployTopBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.coral,
  },
  deployTopText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "800",
    color: TACTICAL_COLORS.white,
    letterSpacing: 1.4,
  },
  bodyRow: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  gridScroll: {
    flex: 1,
  },
  gridColumns: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 8,
  },
  column: {
    width: 128,
    gap: 5,
  },
  colHeader: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 1.3,
    marginBottom: 1,
  },
  colHeaderSub: {
    marginTop: 4,
  },
  weaponCard: {
    padding: 7,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  shieldCard: {
    padding: 9,
    borderRadius: 5,
    backgroundColor: TACTICAL_COLORS.glassCard,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    gap: 8,
  },
  cardEquipped: {
    borderColor: "rgba(45, 212, 191, 0.52)",
  },
  cardSelected: {
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: "rgba(45, 212, 191, 0.14)",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  cardName: {
    flex: 1,
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  equippedTag: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    backgroundColor: TACTICAL_COLORS.teal,
  },
  equippedTagText: {
    fontFamily: MONO_FONT,
    fontSize: 7,
    fontWeight: "900",
    color: "#0B1016",
  },
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 2,
  },
  cardFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardMeta: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    color: TACTICAL_COLORS.textMuted,
  },
  shieldIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  shieldHpBig: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "900",
    color: TACTICAL_COLORS.teal,
  },
  inspector: {
    width: 238,
    padding: 12,
    borderRadius: 6,
    backgroundColor: TACTICAL_COLORS.glassBgStrong,
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
    justifyContent: "space-between",
  },
  inspectorTop: {
    gap: 4,
  },
  inspectorCategory: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "700",
    color: TACTICAL_COLORS.teal,
    letterSpacing: 1.0,
  },
  inspectorName: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "900",
    color: TACTICAL_COLORS.textPrimary,
    letterSpacing: 1.2,
  },
  badgesRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 2,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: "rgba(226, 232, 240, 0.08)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.glassBorder,
  },
  badgePillTeal: {
    borderColor: TACTICAL_COLORS.teal,
    backgroundColor: TACTICAL_COLORS.tealGlow,
  },
  badgeText: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "700",
    color: TACTICAL_COLORS.textPrimary,
  },
  badgeTextTeal: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "800",
    color: TACTICAL_COLORS.teal,
  },
  inspectorIconBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  statsGroup: {
    gap: 6,
  },
  statRow: {
    gap: 2,
  },
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statLabel: {
    fontFamily: MONO_FONT,
    fontSize: 8,
    fontWeight: "700",
    color: TACTICAL_COLORS.textMuted,
    letterSpacing: 0.7,
  },
  statValue: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    fontWeight: "800",
    color: TACTICAL_COLORS.textPrimary,
  },
  statTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(226, 232, 240, 0.14)",
    overflow: "hidden",
  },
  statFill: {
    height: "100%",
  },
  rangeRow: {
    gap: 3,
    marginTop: 2,
  },
  rangeMiniBars: {
    flexDirection: "row",
    gap: 5,
  },
  rangeMiniCol: {
    flex: 1,
    gap: 2,
  },
  rangeMiniTrack: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "rgba(226, 232, 240, 0.14)",
    overflow: "hidden",
  },
  rangeMiniFill: {
    height: "100%",
    backgroundColor: TACTICAL_COLORS.amber,
  },
  rangeMiniText: {
    fontFamily: MONO_FONT,
    fontSize: 7,
    color: TACTICAL_COLORS.textMuted,
  },
  shieldDesc: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    lineHeight: 14,
    color: TACTICAL_COLORS.textMuted,
    marginTop: 8,
  },
  inspectorActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  equipBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.teal,
    alignItems: "center",
  },
  equipBtnActive: {
    backgroundColor: "rgba(45, 212, 191, 0.18)",
    borderWidth: 1,
    borderColor: TACTICAL_COLORS.teal,
  },
  equipBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: "#0B1016",
    letterSpacing: 1.1,
  },
  equipBtnTextActive: {
    color: TACTICAL_COLORS.teal,
  },
  deployBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 4,
    backgroundColor: TACTICAL_COLORS.coral,
    alignItems: "center",
  },
  deployBtnText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: "900",
    color: TACTICAL_COLORS.white,
    letterSpacing: 1.1,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
