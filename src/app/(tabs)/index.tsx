import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import * as ExpoLinking from "expo-linking";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, Image, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Avatar,
  ModerationSheet,
  Notice,
  Page,
  PostCard,
  SectionHeading,
  StoryViewer,
} from "../../components/NexusUI";
import { useNexus, type Post, type Story } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const logoSize = Math.min(64, Math.max(44, width * 0.13));
  const {
    posts,
    players,
    followedPlayers,
    account,
    likedPosts,
    savedPosts,
    repostedPosts,
    blockedPlayers,
    stories,
    viewedStories,
    commentsByPost,
    unreadCount,
    storageError,
    toggleLike,
    toggleSave,
    toggleRepost,
    toggleFollow,
    addComment,
    deletePost,
    archivePost,
    addStory,
    markStoryViewed,
    blockPlayer,
    reportPlayer,
  } = useNexus();
  const [moderationTarget, setModerationTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [activeStory, setActiveStory] = useState<Story | null>(null);

  const visiblePosts = useMemo(
    () => posts.filter((post) => !blockedPlayers.has(post.author.id)),
    [posts, blockedPlayers],
  );
  const onlinePlayers = players.filter((player) =>
    player.online && followedPlayers.has(player.id) && !blockedPlayers.has(player.id),
  );
  const currentUserStories = stories.filter((story) => story.authorId === "alex.morgan");
  const onlineStories = stories.filter((story) =>
    story.authorId !== "alex.morgan" && onlinePlayers.some((player) => player.id === story.authorId),
  );

  async function createStory() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice("Autorisez l’accès à votre galerie pour ajouter une story.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
      });
      if (!result.canceled && result.assets[0]) {
        await addStory(result.assets[0].uri);
        setNotice("Votre story est publiée pour les prochaines 24 heures.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible d’ajouter la story : ${error.message}` : "Impossible d’ajouter la story.");
    }
  }

  function postUrl(post: Post) {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return `${window.location.origin}/post/${encodeURIComponent(post.id)}`;
    }
    return ExpoLinking.createURL(`/post/${encodeURIComponent(post.id)}`);
  }

  async function sharePost(post: Post) {
    const url = postUrl(post);
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `NEXUS · ${post.author.username}`, text: post.caption, url });
      } else if (Platform.OS !== "web") {
        await Share.share({ title: `NEXUS · ${post.author.username}`, message: `${post.caption}\n${url}`, url });
      } else {
        await Clipboard.setStringAsync(url);
        setNotice("Le partage système n’est pas disponible ici : le lien a été copié.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setNotice(error instanceof Error ? `Impossible de partager : ${error.message}` : "Impossible de partager cette publication.");
    }
  }

  async function copyPostLink(post: Post) {
    try {
      await Clipboard.setStringAsync(postUrl(post));
      setNotice("Lien de la publication copié.");
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible de copier le lien : ${error.message}` : "Impossible de copier le lien.");
    }
  }

  async function removePost(postId: string) {
    try {
      await deletePost(postId);
      setNotice("Publication supprimée.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de supprimer la publication.");
    }
  }

  async function archivePublication(postId: string) {
    try {
      await archivePost(postId);
      setNotice("Publication archivée.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d’archiver cette publication.");
    }
  }

  return (
    <>
      <Page>
        <View style={styles.brandHeader}>
          <Image
            source={require("../../../assets/nexus-logo.png")}
            style={{ width: logoSize, height: logoSize }}
            resizeMode="contain"
            accessibilityLabel="Logo NEXUS"
          />
          <Text style={styles.brandName}>NEXUS</Text>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Messages"
              onPress={() => router.push("/messages")}
              style={styles.headerAction}
            >
              <Ionicons name="paper-plane-outline" size={20} color={theme.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unreadCount ? `Notifications, ${unreadCount} non lues` : "Notifications"}
              onPress={() => router.push("/notifications")}
              style={styles.headerAction}
            >
              <Ionicons name="notifications-outline" size={21} color={theme.text} />
              {unreadCount > 0 ? (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>
        {storageError ? <Notice>Erreur de synchronisation : {storageError}</Notice> : null}

        <View style={styles.section}>
          <SectionHeading
            title="Joueurs suivis en ligne"
            action={
              <Pressable onPress={() => router.push("/community")} accessibilityRole="button">
                <Text style={styles.actionLink}>Trouver une équipe →</Text>
              </Pressable>
            }
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.onlineRow}>
            <View style={styles.onlinePlayer}>
              <Pressable
                onPress={() => currentUserStories.length
                  ? setActiveStory(currentUserStories[0])
                  : createStory()}
                style={[styles.storyRing, styles.ownStoryRing]}
                accessibilityRole="button"
                accessibilityLabel={currentUserStories.length ? "Voir votre story" : "Ajouter votre story"}
              >
                <Avatar uri="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80" size={52} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ajouter une story"
                onPress={createStory}
                style={styles.storyPlus}
                hitSlop={4}
              >
                <Ionicons name="add" size={18} color="#101318" />
              </Pressable>
              <Text style={styles.onlineName}>Votre story</Text>
            </View>
            {onlinePlayers.map((player) => (
              <Pressable
                key={player.id}
                onPress={() => {
                  const story = onlineStories.find((item) => item.authorId === player.id);
                  if (story) {
                    setActiveStory(story);
                    markStoryViewed(story.id);
                  }
                }}
                style={styles.onlinePlayer}
                accessibilityRole="button"
                accessibilityLabel={`Voir la story de ${player.username}`}
              >
                <View style={[styles.storyRing, viewedStories.has(`demo-story-${player.id}`) && styles.storyViewed]}>
                  <Avatar uri={player.avatar} size={52} />
                  <View style={styles.onlineDot} />
                </View>
                <Text style={styles.onlineName}>{player.username}</Text>
              </Pressable>
            ))}
            {onlinePlayers.length === 0 ? (
              <Text style={styles.storyHint}>Suivez des joueurs pour voir leurs stories et leur statut en ligne.</Text>
            ) : null}
          </ScrollView>
        </View>

        <View style={styles.feedSection}>
          {visiblePosts.length ? (
            visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                liked={likedPosts.has(post.repostOfPostId ?? post.id)}
                saved={savedPosts.has(post.repostOfPostId ?? post.id)}
                reposted={repostedPosts.has(post.repostOfPostId ?? post.id)}
                followed={followedPlayers.has(post.author.id)}
                isOwnPost={account ? account.id === post.author.id : post.author.id === "alex.morgan"}
                comments={commentsByPost[post.repostOfPostId ?? post.id] ?? []}
                onLike={() => toggleLike(post.repostOfPostId ?? post.id)}
                onFollow={() => toggleFollow(post.author.id)}
                onComment={(text) => addComment(post.repostOfPostId ?? post.id, text)}
                onRepost={() => toggleRepost(post.repostOfPostId ?? post.id)}
                onShare={() => sharePost(post)}
                onSave={() => toggleSave(post.repostOfPostId ?? post.id)}
                onReport={() => setModerationTarget(post.author.id)}
                onAboutAccount={() => setNotice(`Compte @${post.author.username} · ${post.rank} · ${post.role} · ${post.author.winRate}% de victoires.`)}
                onAboutPost={() => setNotice(`${post.kind} publiée ${post.createdAt} · ${post.likes} j’aime · ${post.reposts} republications.`)}
                onOpen={() => router.push({ pathname: "/post/[id]", params: { id: post.repostOfPostId ?? post.id } })}
                onOpenProfile={account ? () => router.push({
                  pathname: "/[username]",
                  params: { username: post.author.username },
                }) : undefined}
                onCopyLink={() => copyPostLink(post)}
                onDelete={() => removePost(post.id)}
                onArchive={() => archivePublication(post.id)}
              />
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Aucune publication</Text>
              <Text style={styles.emptyText}>Les nouvelles publications de la communauté apparaîtront ici.</Text>
            </View>
          )}
        </View>
        <Text style={styles.disclaimer}>
          NEXUS est indépendant et n’est ni affilié à Moonton ni approuvé par Mobile Legends: Bang Bang.
        </Text>
      </Page>
      <ModerationSheet
        username={moderationTarget}
        visible={moderationTarget !== null}
        onClose={() => setModerationTarget(null)}
        onBlock={(username) => {
          blockPlayer(username);
          setModerationTarget(null);
          setNotice(`${username} est bloqué dans cette session.`);
        }}
        onReport={(username, reason) => {
          reportPlayer(username, reason);
          setModerationTarget(null);
          setNotice(`Le signalement de ${username} a été enregistré dans cette session.`);
        }}
      />
      <StoryViewer
        story={activeStory}
        stories={stories}
        onClose={() => setActiveStory(null)}
        onViewed={markStoryViewed}
      />
      {notice ? (
        <Pressable style={styles.toast} onPress={() => setNotice("")} accessibilityRole="button">
          <Text style={styles.toastText}>{notice}  ×</Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  brandHeader: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 2 },
  brandName: { color: theme.text, fontSize: 20, fontWeight: "800", letterSpacing: 2.5 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 7, marginLeft: "auto" },
  headerAction: { position: "relative", width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 19, backgroundColor: theme.surface },
  headerBadge: { position: "absolute", top: -3, right: -3, minWidth: 17, height: 17, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.background, borderRadius: 9, backgroundColor: "#e54c63", paddingHorizontal: 4 },
  headerBadgeText: { color: theme.white, fontSize: 8, fontWeight: "800" },
  section: { gap: 14, marginTop: 4 },
  onlineRow: { alignItems: "flex-start", gap: 15, paddingVertical: 3, paddingRight: 10 },
  onlinePlayer: { width: 70, alignItems: "center", gap: 5 },
  storyRing: { width: 58, height: 58, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#cfd3d1", borderRadius: 29, padding: 2 },
  ownStoryRing: { borderColor: "#606668" },
  storyViewed: { borderColor: "#555b5d" },
  storyPlus: { position: "absolute", right: 7, bottom: 21, width: 20, height: 20, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: theme.background, borderRadius: 10, backgroundColor: "#dce0de" },
  storyHint: { maxWidth: 180, color: theme.muted, fontSize: 9, lineHeight: 14, paddingTop: 13 },
  onlineDot: { position: "absolute", right: 0, bottom: 1, width: 11, height: 11, borderWidth: 2, borderColor: theme.background, borderRadius: 6, backgroundColor: "#e1e4e2" },
  onlineName: { maxWidth: 74, color: theme.text, fontSize: 9, fontWeight: "600" },
  actionLink: { color: "#e2e4e3", fontSize: 9, fontWeight: "600" },
  feedSection: { gap: 13, marginTop: 5 },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 40 },
  emptyTitle: { color: theme.text, fontSize: 13, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 10 },
  disclaimer: { color: theme.muted, fontSize: 9, lineHeight: 14, marginTop: 4 },
  toast: { position: "absolute", right: 15, bottom: 18, maxWidth: 330, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.surfaceRaised, padding: 12 },
  toastText: { color: theme.text, fontSize: 10, lineHeight: 14 },
});
