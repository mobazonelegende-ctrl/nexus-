import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ComponentProps } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Avatar, Page, PageHeading } from "../../components/NexusUI";
import { useNexus, type AppNotification } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const icons: Record<AppNotification["type"], ComponentProps<typeof Ionicons>["name"]> = {
  follow: "person-add-outline",
  team_invite: "people-outline",
  like: "heart-outline",
  repost: "repeat-outline",
  comment: "chatbubble-outline",
  message: "paper-plane-outline",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, players, posts, markAsRead, markAllAsRead, unreadCount } = useNexus();

  useFocusEffect(useCallback(() => {
    markAllAsRead();
  }, [markAllAsRead]));

  function openNotification(notification: AppNotification) {
    markAsRead(notification.id);
    if (!notification.targetId) return;

    if (notification.type === "follow" || notification.type === "team_invite") {
      const player = players.find((item) => item.id === notification.targetId);
      const targetHandle = player?.username
        ?? notification.message.match(/@([a-zA-Z0-9_.]+)/)?.[1];
      if (targetHandle) {
        router.push({ pathname: "/[username]", params: { username: targetHandle } });
      }
      return;
    }

    if (notification.type === "message") {
      router.push({ pathname: "/messages", params: { conversationId: notification.targetId } });
      return;
    }

    if (posts.some((post) => post.id === notification.targetId
      || post.repostOfPostId === notification.targetId)) {
      router.push({ pathname: "/post/[id]", params: { id: notification.targetId } });
    }
  }

  return (
    <Page>
      <View style={styles.heading}>
        <PageHeading
          eyebrow="VOTRE ACTIVITÉ"
          title="Notifications."
          subtitle="Retrouvez les suivis, invitations et interactions de la communauté."
        />
        {unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={markAllAsRead}
            style={styles.markAll}
          >
            <Text style={styles.markAllText}>Tout marquer comme lu</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.list}>
        {notifications.map((notification) => (
          <Pressable
            key={notification.id}
            accessibilityRole={notification.targetId ? "button" : undefined}
            accessibilityState={{ selected: !notification.read }}
            onPress={() => openNotification(notification)}
            style={[styles.row, !notification.read && styles.unreadRow]}
          >
            <View style={styles.avatarWrap}>
              <Avatar
                uri={players.find((player) => player.id === notification.targetId)?.avatar
                  ?? players.find((player) => player.id === notification.actorId)?.avatar
                  ?? players[0]?.avatar
                  ?? ""}
                size={42}
              />
              <View style={styles.typeIcon}>
                <Ionicons name={icons[notification.type]} size={13} color={theme.text} />
              </View>
            </View>
            <View style={styles.copy}>
              <Text style={styles.message}>{notification.message}</Text>
              <Text style={styles.date}>
                {new Date(notification.createdAt).toLocaleString("fr-FR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </Text>
            </View>
            {!notification.read ? <View style={styles.unreadDot} /> : null}
          </Pressable>
        ))}
        {notifications.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={34} color={theme.muted} />
            <Text style={styles.emptyTitle}>Aucune notification</Text>
            <Text style={styles.emptyText}>Les nouvelles activités apparaîtront ici.</Text>
          </View>
        ) : null}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 14 },
  markAll: { alignSelf: "flex-start", paddingVertical: 5 },
  markAllText: { color: "#cdb4ff", fontSize: 11, fontWeight: "700" },
  list: { marginTop: 18, borderTopWidth: 1, borderTopColor: theme.border },
  row: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  unreadRow: { backgroundColor: "#ffffff08" },
  avatarWrap: { position: "relative" },
  typeIcon: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 21,
    height: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.background,
    borderRadius: 11,
    backgroundColor: theme.surfaceRaised,
  },
  copy: { flex: 1, gap: 6 },
  message: { color: theme.text, fontSize: 11, lineHeight: 16 },
  date: { color: theme.muted, fontSize: 9 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#b99aff" },
  empty: { alignItems: "center", gap: 10, paddingVertical: 48 },
  emptyTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 10 },
});
