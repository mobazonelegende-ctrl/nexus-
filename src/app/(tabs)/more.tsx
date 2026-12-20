import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Page, PageHeading } from "../../components/NexusUI";
import { useNexus } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const menuItems = [
  {
    label: "Messages",
    description: "Retrouvez vos conversations.",
    icon: "paper-plane-outline",
    href: "/messages",
  },
  {
    label: "Notifications",
    description: "Suivis, invitations et interactions.",
    icon: "notifications-outline",
    href: "/notifications",
  },
  {
    label: "Activité",
    description: "Consultez votre activité récente.",
    icon: "radio-outline",
    href: "/notifications",
  },
  {
    label: "Statistiques",
    description: "Consultez les statistiques de votre profil.",
    icon: "bar-chart-outline",
    href: "/profile",
  },
] as const;

export default function MoreScreen() {
  const router = useRouter();
  const { unreadCount } = useNexus();

  return (
    <Page maxWidth={640}>
      <PageHeading eyebrow="NAVIGATION" title="Plus." subtitle="Accédez à vos conversations et à votre activité." />
      <View style={styles.menu}>
        {menuItems.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label === "Notifications" && unreadCount
              ? `${item.label}, ${unreadCount} non lue${unreadCount === 1 ? "" : "s"}`
              : item.label}
            onPress={() => router.push(item.href)}
            style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={21} color={theme.text} />
              {item.label === "Notifications" && unreadCount > 0 ? <View style={styles.badge} /> : null}
            </View>
            <View style={styles.copy}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.description}>{item.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.muted} />
          </Pressable>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  menu: { gap: 8, marginTop: 16 },
  menuItem: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: theme.surface, paddingHorizontal: 16, paddingVertical: 11 },
  menuItemPressed: { backgroundColor: theme.surfaceRaised },
  iconWrap: { width: 34, height: 34, alignItems: "center", justifyContent: "center", position: "relative" },
  badge: { position: "absolute", top: 3, right: 3, width: 8, height: 8, borderRadius: 4, backgroundColor: "#e54c63", borderWidth: 1, borderColor: theme.surface },
  copy: { flex: 1, gap: 3 },
  label: { color: theme.text, fontSize: 14, fontWeight: "700" },
  description: { color: theme.muted, fontSize: 11 },
});
