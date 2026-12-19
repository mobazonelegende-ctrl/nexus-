import { useEffect, useRef, useState } from "react";
import { Tabs, usePathname, useRouter, type Href } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Animated,
  Easing,
  Image,
  Pressable,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ComponentProps } from "react";
import { RightRail } from "../../components/RightRail";
import { usePersonalProfile } from "../../context/PersonalProfileContext";
import { theme } from "../../constants/theme";
import {
  FEED_MAX_WIDTH,
  getFeedRightRailGap,
  RIGHT_RAIL_BREAKPOINT,
  RIGHT_RAIL_EDGE_GAP,
  RIGHT_RAIL_WIDTH,
} from "../../constants/layout";

const tabItems = [
  { name: "index", title: "Accueil", icon: "home-outline", activeIcon: "home" },
  { name: "explore", title: "Explorer", icon: "compass-outline", activeIcon: "compass" },
  { name: "publish", title: "Publier", icon: "add-circle-outline", activeIcon: "add-circle" },
  { name: "community", title: "Communauté", icon: "people-outline", activeIcon: "people" },
  { name: "profile", title: "Profil", icon: "person-circle-outline", activeIcon: "person-circle" },
] as const;

type SidebarItem = {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  activeIcon?: ComponentProps<typeof Ionicons>["name"];
  href?: Href;
};

const sidebarItems: SidebarItem[] = [
  { label: "Accueil", icon: "home-outline", activeIcon: "home", href: "/" },
  { label: "Vidéos", icon: "play-circle-outline", activeIcon: "play-circle" },
  { label: "Messages", icon: "paper-plane-outline" },
  { label: "Rechercher", icon: "search-outline", href: "/explore" },
  { label: "Notifications", icon: "heart-outline", activeIcon: "heart" },
  { label: "Publier", icon: "add-circle-outline", activeIcon: "add-circle", href: "/publish" },
  { label: "Statistiques", icon: "bar-chart-outline", activeIcon: "bar-chart" },
  { label: "Profil", icon: "person-circle-outline", activeIcon: "person-circle", href: "/profile" },
  { label: "Communauté", icon: "people-outline", activeIcon: "people", href: "/community" },
  { label: "Activité", icon: "radio-outline" },
  { label: "Tendances", icon: "trending-up-outline" },
  { label: "Plus", icon: "menu-outline" },
];

const SIDEBAR_MAIN_GAP = 100;
const SIDEBAR_COLLAPSED_WIDTH = 72;
const SIDEBAR_EXPANDED_WIDTH = 220;

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { profile } = usePersonalProfile();
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const sidebarWidth = useRef(new Animated.Value(SIDEBAR_COLLAPSED_WIDTH)).current;
  const desktop = width >= 760;
  const showRightRail = width >= RIGHT_RAIL_BREAKPOINT;
  const feedGap = getFeedRightRailGap(width);
  const feedWidthBreakpoint =
    width
    - SIDEBAR_MAIN_GAP
    - RIGHT_RAIL_WIDTH
    - RIGHT_RAIL_EDGE_GAP
    - feedGap
    - FEED_MAX_WIDTH;
  const railLeft = feedWidthBreakpoint > SIDEBAR_COLLAPSED_WIDTH
    && feedWidthBreakpoint < SIDEBAR_EXPANDED_WIDTH
    ? sidebarWidth.interpolate({
        inputRange: [SIDEBAR_COLLAPSED_WIDTH, feedWidthBreakpoint, SIDEBAR_EXPANDED_WIDTH],
        outputRange: [
          getRightRailLeft(SIDEBAR_COLLAPSED_WIDTH, width),
          getRightRailLeft(feedWidthBreakpoint, width),
          getRightRailLeft(SIDEBAR_EXPANDED_WIDTH, width),
        ],
      })
    : sidebarWidth.interpolate({
        inputRange: [SIDEBAR_COLLAPSED_WIDTH, SIDEBAR_EXPANDED_WIDTH],
        outputRange: [
          getRightRailLeft(SIDEBAR_COLLAPSED_WIDTH, width),
          getRightRailLeft(SIDEBAR_EXPANDED_WIDTH, width),
        ],
      });

  useEffect(() => {
    Animated.timing(sidebarWidth, {
      toValue: sidebarExpanded ? SIDEBAR_EXPANDED_WIDTH : SIDEBAR_COLLAPSED_WIDTH,
      duration: 200,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    }).start();
  }, [sidebarExpanded, sidebarWidth]);

  return (
    <View style={[styles.root, desktop && styles.desktopRoot]}>
      {desktop ? (
        <Animated.View
          style={[styles.sidebar, { width: sidebarWidth }]}
          onPointerEnter={() => setSidebarExpanded(true)}
          onPointerLeave={() => setSidebarExpanded(false)}
        >
          <ScrollView
            style={styles.sidebarScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sidebarContent}
          >
            <View style={styles.sidebarLogoRow}>
              <Image
                source={require("../../../assets/nexus-logo.png")}
                style={styles.sidebarLogo}
                resizeMode="contain"
                accessibilityLabel="Logo NEXUS"
              />
              <Text
                pointerEvents="none"
                style={[styles.sidebarLogoLabel, !sidebarExpanded && styles.sidebarLogoLabelHidden]}
              >
                NEXUS
              </Text>
            </View>
            <View style={styles.sidebarMainItems}>
              {sidebarItems.slice(0, 8).map((item) => {
                const href = item.href;
                return (
                  <SidebarNavButton
                    key={item.label}
                    item={item}
                    active={href === pathname || (href === "/" && pathname === "/")}
                    expanded={sidebarExpanded}
                    profileAvatarUri={item.label === "Profil" ? profile.photoUri : undefined}
                    onPress={href ? () => router.push(href) : undefined}
                  />
                );
              })}
            </View>
            <View style={styles.sidebarBottomItems}>
              {sidebarItems.slice(8).map((item) => {
                const href = item.href;
                return (
                  <SidebarNavButton
                    key={item.label}
                    item={item}
                    active={href === pathname}
                    expanded={sidebarExpanded}
                    onPress={href ? () => router.push(href) : undefined}
                  />
                );
              })}
            </View>
          </ScrollView>
        </Animated.View>
      ) : null}
      <View style={styles.tabsContainer}>
        <Tabs
          screenOptions={{
          headerShown: false,
          tabBarPosition: desktop ? "left" : "bottom",
          tabBarVariant: desktop ? "material" : "uikit",
          tabBarActiveTintColor: theme.text,
          tabBarInactiveTintColor: theme.muted,
          tabBarShowLabel: !desktop,
          tabBarHideOnKeyboard: true,
          tabBarStyle: desktop
            ? {
                width: 0,
                minWidth: 0,
                borderRightWidth: 0,
                backgroundColor: theme.background,
                padding: 0,
              }
            : {
                height: 66,
                borderTopColor: theme.border,
                backgroundColor: theme.background,
                paddingTop: 5,
                paddingBottom: 4,
              },
          tabBarItemStyle: desktop
            ? { width: 0, height: 0, minHeight: 0, margin: 0, padding: 0 }
            : { minHeight: 52 },
          tabBarLabelStyle: {
            fontSize: desktop ? 12 : 8,
            fontWeight: "600",
          },
          sceneStyle: {
            backgroundColor: theme.background,
          },
          }}
        >
          {tabItems.map((item) => (
            <Tabs.Screen
              key={item.name}
              name={item.name}
              options={{
                title: item.title,
                tabBarButton: desktop ? () => null : undefined,
                tabBarAccessibilityLabel: item.title,
                tabBarIcon: ({ focused }) => item.name === "profile" && profile.photoUri ? (
                  <Image source={{ uri: profile.photoUri }} style={styles.tabProfileAvatar} />
                ) : (
                  <Ionicons
                    name={focused ? item.activeIcon : item.icon}
                    size={item.name === "publish" ? 25 : 22}
                    color={focused ? "#b99aff" : theme.muted}
                  />
                ),
              }}
            />
          ))}
        </Tabs>
      </View>
      {showRightRail ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.rightRailOverlay, { left: railLeft }]}
        >
          <ScrollView showsVerticalScrollIndicator={false} style={styles.rightRailScroll}>
            <RightRail />
          </ScrollView>
        </Animated.View>
      ) : null}
    </View>
  );
}

function getRightRailLeft(sidebarWidth: number, viewportWidth: number) {
  const feedGap = getFeedRightRailGap(viewportWidth);
  const availableFeedWidth = Math.max(
    0,
    viewportWidth
      - sidebarWidth
      - SIDEBAR_MAIN_GAP
      - RIGHT_RAIL_WIDTH
      - RIGHT_RAIL_EDGE_GAP
      - feedGap,
  );
  return sidebarWidth + SIDEBAR_MAIN_GAP + Math.min(FEED_MAX_WIDTH, availableFeedWidth) + feedGap;
}

function SidebarNavButton({
  item,
  active,
  expanded,
  profileAvatarUri,
  onPress,
}: {
  item: SidebarItem;
  active: boolean;
  expanded: boolean;
  profileAvatarUri?: string;
  onPress?: () => void;
}) {
  const hover = useRef(new Animated.Value(0)).current;
  const pressed = useRef(new Animated.Value(0)).current;
  const labelProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(labelProgress, {
      toValue: expanded ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [expanded, labelProgress]);

  const hoverScale = hover.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const pressScale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] });
  const labelTranslate = labelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-6, 0],
  });

  function animateHoverIn() {
    hover.stopAnimation();
    Animated.timing(hover, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }

  function animateHoverOut() {
    hover.stopAnimation();
    Animated.timing(hover, { toValue: 0, duration: 180, useNativeDriver: true }).start();
  }

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={animateHoverIn}
      onHoverOut={animateHoverOut}
      onPressIn={() => Animated.timing(pressed, { toValue: 1, duration: 70, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(pressed, { toValue: 0, speed: 26, bounciness: 10, useNativeDriver: true }).start()}
      style={styles.sidebarButton}
      accessibilityRole="button"
      accessibilityLabel={onPress ? item.label : `${item.label} (visuel uniquement)`}
      accessibilityState={{ disabled: !onPress, selected: active }}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.sidebarHoverBackground, { opacity: active ? 1 : hover }]}
      />
      <Animated.View
        style={[
          styles.sidebarIcon,
          { transform: [{ scale: hoverScale }, { scale: pressScale }] },
        ]}
      >
        {item.label === "Profil" && profileAvatarUri ? (
          <Image source={{ uri: profileAvatarUri }} style={styles.sidebarProfileAvatar} />
        ) : (
          <Ionicons
            name={active ? item.activeIcon ?? item.icon : item.icon}
            size={25}
            color={active ? theme.text : theme.muted}
          />
        )}
      </Animated.View>
      <Animated.Text
        pointerEvents="none"
        numberOfLines={1}
        style={[
          styles.sidebarLabel,
          active && styles.sidebarLabelActive,
          {
            opacity: labelProgress,
            transform: [{ translateX: labelTranslate }],
          },
        ]}
      >
        {item.label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  desktopRoot: { flexDirection: "row", columnGap: SIDEBAR_MAIN_GAP },
  tabsContainer: { flex: 1, minWidth: 0 },
  sidebar: {
    flexShrink: 0,
    height: "100%",
    borderRightWidth: 1,
    borderRightColor: theme.border,
    backgroundColor: theme.background,
  },
  sidebarScroll: { flex: 1 },
  sidebarContent: {
    flexGrow: 1,
    alignItems: "stretch",
    paddingHorizontal: 8,
    paddingTop: 18,
    paddingBottom: 18,
  },
  sidebarLogoRow: {
    height: 44,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    marginBottom: 22,
    position: "relative",
  },
  sidebarLogo: { width: 44, height: 44 },
  sidebarLogoLabel: {
    position: "absolute",
    left: 56,
    color: theme.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  sidebarLogoLabelHidden: { opacity: 0 },
  sidebarMainItems: { alignItems: "stretch", gap: 8 },
  sidebarBottomItems: { alignItems: "stretch", gap: 8, marginTop: "auto" },
  sidebarButton: {
    width: "100%",
    height: 48,
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    borderRadius: 14,
    overflow: "visible",
    paddingHorizontal: 14,
  },
  sidebarHoverBackground: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: theme.surfaceRaised,
  },
  sidebarIcon: { zIndex: 1 },
  sidebarProfileAvatar: { width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: "#ffffff33" },
  tabProfileAvatar: { width: 23, height: 23, borderRadius: 12, borderWidth: 1, borderColor: "#ffffff33" },
  sidebarLabel: {
    position: "absolute",
    left: 56,
    top: 15,
    color: theme.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  sidebarLabelActive: { color: theme.text },
  rightRailOverlay: {
    position: "absolute",
    top: 24,
    bottom: 14,
    width: RIGHT_RAIL_WIDTH,
    backgroundColor: theme.background,
    zIndex: 2,
  },
  rightRailScroll: { flex: 1 },
});
