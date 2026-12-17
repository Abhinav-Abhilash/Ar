import React, { useState } from "react";
import {
  Image,
  type ImageSourcePropType,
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
  WEAPON_LIST,
} from "../game-core/weapons";
import { MONO_FONT } from "./tacticalTheme";
import { ShieldIcon } from "./WeaponIcons";

interface ArmoryMenuProps {
  readonly visible: boolean;
  readonly primaryWeaponId: WeaponId;
  readonly sidearmWeaponId: WeaponId;
  readonly equippedShieldId: ShieldId | null;
  readonly onEquipWeapon: (weaponId: WeaponId) => void;
  readonly onEquipShield: (shieldId: ShieldId | null) => void;
  readonly onDeploy: () => void;
}

type ArmoryTabId = WeaponCategory | "shield";

const WEAPON_CARD_IMAGES: Record<WeaponId, ImageSourcePropType> = {
  glock18: require("../../assets/images/weapons/glock18.png"),
  desertEagle: require("../../assets/images/weapons/desertEagle.png"),
  usps: require("../../assets/images/weapons/usps.png"),
  p90: require("../../assets/images/weapons/p90.png"),
  mp5sd: require("../../assets/images/weapons/mp5sd.png"),
  spas12: require("../../assets/images/weapons/spas12.png"),
  aa12: require("../../assets/images/weapons/aa12.png"),
  famas: require("../../assets/images/weapons/famas.png"),
  m4a1s: require("../../assets/images/weapons/m4a1s.png"),
  ak47: require("../../assets/images/weapons/ak47.png"),
  kar98k: require("../../assets/images/weapons/kar98k.png"),
  awm: require("../../assets/images/weapons/awm.png"),
  m249: require("../../assets/images/weapons/m249.png"),
};

const ARMORY_TABS: readonly { readonly id: ArmoryTabId; readonly label: string }[] =
  [
    { id: "sidearm", label: "PISTOLS" },
    { id: "smg", label: "SMG" },
    { id: "shotgun", label: "SHOTGUN" },
    { id: "rifle", label: "RIFLES" },
    { id: "sniper", label: "SNIPER" },
    { id: "heavy", label: "HEAVY" },
    { id: "shield", label: "SHIELDS" },
  ];

const SHIELD_IDS: readonly ShieldId[] = ["lightShield", "heavyShield"];

function formatFireMode(mode: string): string {
  switch (mode) {
    case "burst":
      return "3-ROUND BURST";
    case "semi":
      return "SEMI AUTO";
    default:
      return "FULL AUTO";
  }
}

const StatColumnItem: React.FC<{
  readonly label: string;
  readonly value: string;
  readonly ratio: number;
  readonly accentColor?: string;
}> = ({ label, value, ratio, accentColor = "#2DD4BF" }) => {
  const pct = Math.max(4, Math.min(100, Math.round(ratio * 100)));
  return (
    <View style={styles.statBlock}>
      <View style={styles.statTopRow}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <View style={styles.statTrack}>
        <View
          style={[
            styles.statFill,
            { width: `${pct}%`, backgroundColor: accentColor },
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
  const [activeTab, setActiveTab] = useState<ArmoryTabId>(
    WEAPONS[primaryWeaponId].category
  );
  const [selectedWeaponId, setSelectedWeaponId] =
    useState<WeaponId>(primaryWeaponId);
  const [selectedShieldId, setSelectedShieldId] = useState<ShieldId>(
    equippedShieldId ?? "lightShield"
  );

  const handleSelectTab = (tabId: ArmoryTabId) => {
    setActiveTab(tabId);
    if (tabId !== "shield") {
      const currentSpec = WEAPONS[selectedWeaponId];
      if (currentSpec.category !== tabId) {
        const equippedInTab =
          WEAPONS[primaryWeaponId].category === tabId
            ? primaryWeaponId
            : WEAPONS[sidearmWeaponId].category === tabId
              ? sidearmWeaponId
              : WEAPON_LIST.find((w) => w.category === tabId)?.id;
        if (equippedInTab) {
          setSelectedWeaponId(equippedInTab);
        }
      }
    }
  };

  const tabWeapons =
    activeTab === "shield"
      ? []
      : WEAPON_LIST.filter((w) => w.category === activeTab);

  const isShieldTab = activeTab === "shield";
  const selectedWeapon = WEAPONS[selectedWeaponId];
  const selectedShield = SHIELDS[selectedShieldId];

  const isSelectedEquipped = isShieldTab
    ? equippedShieldId === selectedShieldId
    : selectedWeaponId === primaryWeaponId ||
      selectedWeaponId === sidearmWeaponId;

  const handleEquipPress = () => {
    if (isShieldTab) {
      onEquipShield(isSelectedEquipped ? null : selectedShieldId);
    } else {
      onEquipWeapon(selectedWeaponId);
    }
  };

  const costBadge = (cost: number) => (FREE_PLAY_MODE ? "FREE" : `${cost} CR`);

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
            paddingBottom: Math.max(insets.bottom, 12),
            paddingLeft: Math.max(insets.left, 16),
            paddingRight: Math.max(insets.right, 16),
          },
        ]}
      >
        {/* Top Header Bar Matching Reference */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>ARMORY</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}
            style={styles.tabsScroll}
          >
            {ARMORY_TABS.map((tab) => {
              const isOn = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => handleSelectTab(tab.id)}
                  style={[styles.tabButton, isOn && styles.tabButtonActive]}
                >
                  <Text style={[styles.tabLabel, isOn && styles.tabLabelActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={onDeploy}
            style={({ pressed }) => [
              styles.deployButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.deployText}>DEPLOY</Text>
          </Pressable>
        </View>

        {/* 3-Column Landscape Layout */}
        <View style={styles.bodyRow}>
          {/* Left Column: Weapon / Shield Cards */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.cardsColumnContent}
            style={styles.cardsColumn}
          >
            {!isShieldTab
              ? tabWeapons.map((w) => {
                  const selected = selectedWeaponId === w.id;
                  const equipped =
                    w.id === primaryWeaponId || w.id === sidearmWeaponId;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => setSelectedWeaponId(w.id)}
                      style={({ pressed }) => [
                        styles.itemCard,
                        selected && styles.itemCardSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {w.name.toUpperCase()}
                        </Text>
                        <Text
                          style={[
                            styles.cardTag,
                            !equipped && styles.cardCostTag,
                          ]}
                        >
                          {equipped ? "EQUIPPED" : costBadge(w.cost)}
                        </Text>
                      </View>
                      <Image
                        source={WEAPON_CARD_IMAGES[w.id]}
                        resizeMode="contain"
                        style={styles.cardImage}
                      />
                    </Pressable>
                  );
                })
              : SHIELD_IDS.map((id) => {
                  const s = SHIELDS[id];
                  const selected = selectedShieldId === id;
                  const equipped = equippedShieldId === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setSelectedShieldId(id)}
                      style={({ pressed }) => [
                        styles.itemCard,
                        styles.shieldCard,
                        selected && styles.itemCardSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {s.name.toUpperCase()}
                        </Text>
                        <Text
                          style={[
                            styles.cardTag,
                            !equipped && styles.cardCostTag,
                          ]}
                        >
                          {equipped ? "EQUIPPED" : costBadge(s.cost)}
                        </Text>
                      </View>
                      <View style={styles.shieldCardBody}>
                        <ShieldIcon shieldId={id} size={42} />
                        <Text style={styles.shieldHpTag}>+{s.shieldHp} HP</Text>
                      </View>
                    </Pressable>
                  );
                })}
          </ScrollView>

          {/* Center Showcase Panel */}
          <View style={styles.showcasePanel}>
            {!isShieldTab ? (
              <>
                <View style={styles.showcaseHeader}>
                  <View>
                    <Text style={styles.showcaseName}>
                      {selectedWeapon.name}
                    </Text>
                    <Text style={styles.showcaseSub}>
                      {formatFireMode(selectedWeapon.fireMode)}
                      {"  //  "}
                      {selectedWeapon.optimalRangeLabel} RANGE
                    </Text>
                  </View>
                  <View style={styles.costPill}>
                    <Text style={styles.costPillText}>
                      {costBadge(selectedWeapon.cost)}
                    </Text>
                  </View>
                </View>

                <View style={styles.showcaseImageWrap}>
                  <Image
                    source={WEAPON_CARD_IMAGES[selectedWeapon.id]}
                    resizeMode="contain"
                    style={styles.showcaseImage}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.showcaseHeader}>
                  <View>
                    <Text style={styles.showcaseName}>
                      {selectedShield.name}
                    </Text>
                    <Text style={styles.showcaseSub}>
                      {`+${selectedShield.shieldHp} ARMOR  //  66% ABSORPTION`}
                    </Text>
                  </View>
                  <View style={styles.costPill}>
                    <Text style={styles.costPillText}>
                      {costBadge(selectedShield.cost)}
                    </Text>
                  </View>
                </View>

                <View style={styles.showcaseImageWrap}>
                  <ShieldIcon shieldId={selectedShield.id} size={112} />
                  <Text style={styles.shieldShowcaseDesc}>
                    {selectedShield.description}
                  </Text>
                </View>
              </>
            )}

            <Pressable
              onPress={handleEquipPress}
              style={({ pressed }) => [
                styles.equipButton,
                isSelectedEquipped && styles.equipButtonEquipped,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.equipText,
                  isSelectedEquipped && styles.equipTextEquipped,
                ]}
              >
                {isShieldTab && isSelectedEquipped
                  ? "UNEQUIP"
                  : isSelectedEquipped
                    ? "EQUIPPED"
                    : "EQUIP"}
              </Text>
            </Pressable>
          </View>

          {/* Right Stats Column */}
          <View style={styles.statsColumn}>
            {!isShieldTab ? (
              <>
                <StatColumnItem
                  label="Body damage"
                  value={`${selectedWeapon.bodyDamage}`}
                  ratio={selectedWeapon.bodyDamage / 160}
                />
                <StatColumnItem
                  label="Headshot"
                  value={`${selectedWeapon.headshotDamage}`}
                  ratio={selectedWeapon.headshotDamage / 260}
                  accentColor="#FF4655"
                />
                <StatColumnItem
                  label="Fire rate (RPM)"
                  value={`${selectedWeapon.rpm}`}
                  ratio={selectedWeapon.rpm / 860}
                />
                <StatColumnItem
                  label="Magazine / reserve"
                  value={`${selectedWeapon.magSize} / ${selectedWeapon.reserveMax}`}
                  ratio={selectedWeapon.magSize / 100}
                />
                <StatColumnItem
                  label="Reload (s)"
                  value={(selectedWeapon.reloadMs / 1000).toFixed(2)}
                  ratio={Math.max(0.1, 1 - selectedWeapon.reloadMs / 3200)}
                />
              </>
            ) : (
              <>
                <StatColumnItem
                  label="Shield HP"
                  value={`+${selectedShield.shieldHp}`}
                  ratio={selectedShield.shieldHp / 100}
                />
                <StatColumnItem
                  label="Damage absorbed"
                  value={`${Math.round(selectedShield.absorptionRate * 100)}%`}
                  ratio={selectedShield.absorptionRate}
                />
                <StatColumnItem
                  label="Deployment cost"
                  value={costBadge(selectedShield.cost)}
                  ratio={FREE_PLAY_MODE ? 1 : selectedShield.cost / 1000}
                />
                <View style={styles.shieldNoteBox}>
                  <Text style={styles.shieldNoteText}>
                    Applies in Solo Range, 1v1 Multiplayer, and Drone Waves.
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#0B1016",
    gap: 8,
  },
  headerRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontFamily: MONO_FONT,
    fontSize: 22,
    fontWeight: "900",
    color: "#E2E8F0",
    letterSpacing: 2,
    marginRight: 6,
  },
  tabsScroll: {
    flex: 1,
  },
  tabsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tabButton: {
    height: 44,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabButtonActive: {
    borderBottomColor: "#2DD4BF",
  },
  tabLabel: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 1,
  },
  tabLabelActive: {
    color: "#FFFFFF",
  },
  deployButton: {
    height: 40,
    paddingHorizontal: 22,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
    borderTopLeftRadius: 8,
  },
  deployText: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    fontWeight: "900",
    color: "#0B1016",
    letterSpacing: 1.8,
  },
  bodyRow: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  cardsColumn: {
    width: 224,
    flexGrow: 0,
  },
  cardsColumnContent: {
    gap: 6,
    paddingBottom: 4,
  },
  itemCard: {
    height: 90,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#131A23",
    borderWidth: 1,
    borderColor: "#273140",
    justifyContent: "space-between",
  },
  shieldCard: {
    height: 98,
  },
  itemCardSelected: {
    borderColor: "#2DD4BF",
    backgroundColor: "#16272C",
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  cardTitle: {
    flex: 1,
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "800",
    color: "#E2E8F0",
    letterSpacing: 0.9,
  },
  cardTag: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: "#2DD4BF",
    letterSpacing: 0.8,
  },
  cardCostTag: {
    color: "#94A3B8",
  },
  cardImage: {
    width: "100%",
    height: 56,
  },
  shieldCardBody: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  shieldHpTag: {
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "900",
    color: "#2DD4BF",
  },
  showcasePanel: {
    flex: 1,
    backgroundColor: "#131A23",
    borderWidth: 1,
    borderColor: "#273140",
    padding: 12,
    justifyContent: "space-between",
  },
  showcaseHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  showcaseName: {
    fontFamily: MONO_FONT,
    fontSize: 24,
    fontWeight: "900",
    color: "#E2E8F0",
    lineHeight: 27,
  },
  showcaseSub: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: "#94A3B8",
    letterSpacing: 1,
    marginTop: 2,
  },
  costPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#273140",
    backgroundColor: "#0B1016",
  },
  costPillText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: "800",
    color: "#2DD4BF",
    letterSpacing: 0.8,
  },
  showcaseImageWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  showcaseImage: {
    width: "100%",
    height: "100%",
    maxHeight: 175,
  },
  shieldShowcaseDesc: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 10,
    paddingHorizontal: 14,
  },
  equipButton: {
    height: 44,
    borderWidth: 1,
    borderColor: "#2DD4BF",
    backgroundColor: "#2DD4BF",
    alignItems: "center",
    justifyContent: "center",
  },
  equipButtonEquipped: {
    backgroundColor: "transparent",
  },
  equipText: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: "900",
    color: "#06201C",
    letterSpacing: 2,
  },
  equipTextEquipped: {
    color: "#2DD4BF",
  },
  statsColumn: {
    width: 176,
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  statBlock: {
    gap: 5,
  },
  statTopRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 6,
  },
  statLabel: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: "#94A3B8",
    flexShrink: 1,
  },
  statValue: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: "900",
    color: "#E2E8F0",
  },
  statTrack: {
    height: 4,
    backgroundColor: "#273140",
  },
  statFill: {
    height: 4,
  },
  shieldNoteBox: {
    padding: 8,
    borderWidth: 1,
    borderColor: "#273140",
    backgroundColor: "#131A23",
  },
  shieldNoteText: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    lineHeight: 13,
    color: "#94A3B8",
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
});
