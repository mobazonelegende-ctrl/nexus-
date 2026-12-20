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
import { usePersonalProfile } from "../../context/PersonalProfileContext";
import { useNexus } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const tabItems = [
  { name: "index", title: "Accueil", icon: "home-outline", activeIcon: "home" },
  { name: "videos", title: "Vidéos", icon: "play-circle-outline", activeIcon: "play-circle" },
  { name: "explore", title: "Rechercher", icon: "compass-outline", activeIcon: "compass" },
  { name: "publish", title: "Éditeur", icon: "add-circle-outline", activeIcon: "add-circle" },
  { name: "community", title: "Communauté", icon: "people-outline", activeIcon: "people" },
  { name: "more", title: "Plus", icon: "menu-outline", activeIcon: "menu" },
  { name: "profile", title: "Profil", icon: "person-circle-outline", activeIcon: "person-circle" },
] as const;

type SidebarItem = {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  activeIcon?: ComponentProps<typeof Ionicons>["name"];
  href?: Href;
};

const sidebarMainItems: SidebarItem[] = [
  { label: "Accueil", icon: "home-outline", activeIcon: "home", href: "/" },
  { label: "Vidéos", icon: "play-circle-outline", activeIcon: "play-circle", href: "/videos" },
  { label: "Messages", icon: "paper-plane-outline", href: "/messages" },
  { label: "Rechercher", icon: "search-outline", href: "/explore" },
  { label: "Éditeur", icon: "add-circle-outline", activeIcon: "add-circle", href: "/publish" },
  { label: "Communauté", icon: "people-outline", activeIcon: "people", href: "/community" },
];

const moreMenuItems: SidebarItem[] = [
  { label: "Notifications", icon: "notifications-outline", activeIcon: "notifications", href: "/notifications" },
  { label: "Activité", icon: "radio-outline", href: "/notifications" },
  { label: "Statistiques", icon: "bar-chart-outline", activeIcon: "bar-chart", href: "/profile" },
];

const moreButton: SidebarItem = { label: "Plus", icon: "menu-outline" };

const SIDEBAR_MAIN_GAP = 32;
const SIDEBAR_COLLAPSED_WIDTH = 72;
const SIDEBAR_EXPANDED_WIDTH = 220;

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { profile } = usePersonalProfile();
  const { unreadCount } = useNexus();
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreDotCleared, setMoreDotCleared] = useState(false);
  const sidebarWidth = useRef(new Animated.Value(SIDEBAR_COLLAPSED_WIDTH)).current;
  const previousUnreadCount = useRef(unreadCount);
  const desktop = width >= 760;
  const moreActive = moreMenuItems.some((item) => item.href === pathname);
  const showMoreDot = unreadCount > 0 && !moreDotCleared;

  useEffect(() => {
    Animated.timing(sidebarWidth, {
      toValue: sidebarExpanded ? SIDEBAR_EXPANDED_WIDTH : SIDEBAR_COLLAPSED_WIDTH,
      duration: 200,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    }).start();
  }, [sidebarExpanded, sidebarWidth]);

  useEffect(() => {
    if (unreadCount > previousUnreadCount.current) setMoreDotCleared(false);
    previousUnreadCount.current = unreadCount;
  }, [unreadCount]);

  useEffect(() => {
    if (!desktop && pathname === "/more") setMoreDotCleared(true);
  }, [desktop, pathname]);

  return (
    <View style={[styles.root, desktop && styles.desktopRoot]}>
      {desktop ? (
        <Animated.View
          style={[styles.sidebar, { width: sidebarWidth }]}
          onPointerEnter={() => setSidebarExpanded(true)}
          onPointerLeave={() => {
            setSidebarExpanded(false);
            setMoreOpen(false);
          }}
        >
          <View style={styles.sidebarLayout}>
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
            <ScrollView
              style={styles.sidebarMainScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sidebarMainItems}
            >
              {sidebarMainItems.map((item) => {
                const href = item.href;
                return (
                  <SidebarNavButton
                    key={item.label}
                    item={item}
                    active={href === pathname || (href === "/" && pathname === "/")}
                    expanded={sidebarExpanded || moreOpen}
                    unreadCount={item.label === "Notifications" ? unreadCount : undefined}
                    showDot={item.label === "Notifications" && unreadCount > 0}
                    onPress={href ? () => router.push(href) : undefined}
                  />
                );
              })}
            </ScrollView>
            <View style={styles.sidebarBottomItems}>
              <View style={styles.sidebarDivider} />
              <SidebarNavButton
                item={moreButton}
                active={moreActive}
                expanded={sidebarExpanded || moreOpen}
                showDot={showMoreDot}
                onPress={() => {
                  setSidebarExpanded(true);
                  setMoreDotCleared(true);
                  setMoreOpen((open) => !open);
                }}
              />
              <SidebarNavButton
                item={{ label: "Profil", icon: "person-circle-outline", activeIcon: "person-circle", href: "/profile" }}
                active={pathname === "/profile"}
                expanded={sidebarExpanded || moreOpen}
                profileAvatarUri={profile.photoUri}
                onPress={() => router.push("/profile")}
              />
            </View>
            {moreOpen ? (
              <View style={styles.moreMenuPopover}>
                {moreMenuItems.map((item) => (
                  <SidebarNavButton
                    key={item.label}
                    item={item}
                    active={item.href === pathname}
                    expanded
                    unreadCount={item.label === "Notifications" ? unreadCount : undefined}
                    showDot={item.label === "Notifications" && unreadCount > 0}
                    onPress={() => {
                      if (item.href) router.push(item.href);
                      setMoreOpen(false);
                    }}
                  />
                ))}
              </View>
            ) : null}
          </View>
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
                tabBarIcon: ({ focused }) => (
                  <View style={styles.tabIconWrap}>
                    {item.name === "profile" && profile.photoUri ? (
                      <Image source={{ uri: profile.photoUri }} style={styles.tabProfileAvatar} />
                    ) : (
                      <Ionicons
                        name={focused ? item.activeIcon : item.icon}
                        size={item.name === "publish" ? 25 : 22}
                        color={focused ? "#b99aff" : theme.muted}
                      />
                    )}
                    {item.name === "more" && showMoreDot ? <View style={styles.notificationBadge} /> : null}
                  </View>
                ),
              }}
            />
          ))}
          <Tabs.Screen name="notifications" options={{ href: null }} />
          <Tabs.Screen name="messages" options={{ href: null }} />
        </Tabs>
      </View>
    </View>
  );
}

function SidebarNavButton({
  item,
  active,
  expanded,
  profileAvatarUri,
  unreadCount,
  showDot,
  onPress,
}: {
  item: SidebarItem;
  active: boolean;
  expanded: boolean;
  profileAvatarUri?: string;
  unreadCount?: number;
  showDot?: boolean;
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
  const iconSize = item.label === "Communauté" ? 28 : 25;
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
      accessibilityLabel={onPress
        ? [
          item.label,
          showDot ? "nouvelle activité" : "",
          unreadCount ? `${unreadCount} non lue${unreadCount === 1 ? "" : "s"}` : "",
        ].filter(Boolean).join(", ")
        : `${item.label} (visuel uniquement)`}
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
        <View style={styles.sidebarIconWrap}>
          {item.label === "Profil" && profileAvatarUri ? (
            <Image source={{ uri: profileAvatarUri }} style={styles.sidebarProfileAvatar} />
          ) : (
            <Ionicons
              name={active ? item.activeIcon ?? item.icon : item.icon}
              size={iconSize}
              color={active ? theme.text : theme.muted}
            />
          )}
          {showDot ? (
            <View style={styles.notificationBadge}>
            </View>
          ) : null}
        </View>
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
  root: { flex: 1, minHeight: 0, backgroundColor: theme.background },
  desktopRoot: { flexDirection: "row", columnGap: SIDEBAR_MAIN_GAP },
  tabsContainer: { flex: 1, minWidth: 0, minHeight: 0 },
  sidebar: {
    flexShrink: 0,
    height: "100%",
    minHeight: 0,
    borderRightWidth: 1,
    borderRightColor: theme.border,
    backgroundColor: theme.background,
  },
  sidebarLayout: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 8,
    paddingTop: 18,
    paddingBottom: 18,
  },
  sidebarMainScroll: { flex: 1, minHeight: 0, overflow: "scroll" },
  sidebarLogoRow: {
    height: 44,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    marginBottom: 14,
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
  sidebarMainItems: { alignItems: "stretch", gap: 4 },
  sidebarBottomItems: { flexShrink: 0, alignItems: "stretch", gap: 4, paddingTop: 6 },
  sidebarDivider: { height: 1, backgroundColor: theme.border, marginHorizontal: 10, marginBottom: 4 },
  moreMenuPopover: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 130,
    gap: 4,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 16,
    backgroundColor: theme.background,
    padding: 4,
    zIndex: 5,
    elevation: 8,
  },
  sidebarButton: {
    width: "100%",
    height: 48,
    minHeight: 48,
    flexShrink: 0,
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
  sidebarIcon: {
    zIndex: 1,
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarIconWrap: {
    position: "relative",
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationBadge: {
    position: "absolute",
    top: 3,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.background,
    backgroundColor: "#e54c63",
  },
  sidebarProfileAvatar: { width: 27, height: 27, borderRadius: 14, borderWidth: 1, borderColor: "#ffffff33" },
  tabIconWrap: { position: "relative", alignItems: "center", justifyContent: "center" },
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
});
