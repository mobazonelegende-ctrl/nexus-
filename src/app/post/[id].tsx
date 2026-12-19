import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ExpoLinking from "expo-linking";
import * as Clipboard from "expo-clipboard";
import { Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ModerationSheet,
  Notice,
  Page,
  PostCard,
} from "../../components/NexusUI";
import { useNexus } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    posts,
    followedPlayers,
    account,
    likedPosts,
    savedPosts,
    repostedPosts,
    commentsByPost,
    toggleLike,
    toggleFollow,
    toggleSave,
    toggleRepost,
    addComment,
    deletePost,
    archivePost,
    blockPlayer,
    reportPlayer,
  } = useNexus();
  const [moderationTarget, setModerationTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const post = posts.find((item) => item.id === id);

  function getPostUrl() {
    if (Platform.OS === "web" && typeof window !== "undefined") return window.location.href;
    return ExpoLinking.createURL(`/post/${encodeURIComponent(id)}`);
  }

  async function share() {
    const url = getPostUrl();
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "Publication NEXUS", text: post?.caption, url });
      } else if (Platform.OS !== "web") {
        await Share.share({ message: `${post?.caption ?? ""}\n${url}`, url, title: "Publication NEXUS" });
      } else {
        await Clipboard.setStringAsync(url);
        setNotice("Lien copié : le partage système n’est pas disponible dans ce navigateur.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setNotice(error instanceof Error ? `Impossible de partager : ${error.message}` : "Impossible de partager.");
    }
  }

  async function copyLink() {
    try {
      await Clipboard.setStringAsync(getPostUrl());
      setNotice("Lien de la publication copié.");
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible de copier le lien : ${error.message}` : "Impossible de copier le lien.");
    }
  }

  async function removePost() {
    if (!post) return;
    try {
      await deletePost(post.id);
      router.replace("/");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de supprimer la publication.");
    }
  }

  async function archivePublication() {
    if (!post) return;
    try {
      await archivePost(post.id);
      router.replace("/");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d’archiver cette publication.");
    }
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <>
      <Page maxWidth={780} centered>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={goBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={17} color={theme.text} />
            <Text style={styles.backText}>Retour</Text>
          </Pressable>
          <View style={styles.topBarTitle}>
            <Text style={styles.topBarKicker}>FIL DE LA COMMUNAUTÉ</Text>
            <Text style={styles.topBarHeading}>Publication</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Partager la publication"
            onPress={() => void share()}
            style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
          >
            <Ionicons name="paper-plane-outline" size={18} color={theme.text} />
          </Pressable>
        </View>
        {notice ? <Notice>{notice}</Notice> : null}
        {post ? (
          <PostCard
            post={post}
            liked={likedPosts.has(post.repostOfPostId ?? post.id)}
            saved={savedPosts.has(post.repostOfPostId ?? post.id)}
            reposted={repostedPosts.has(post.repostOfPostId ?? post.id)}
            followed={followedPlayers.has(post.author.id)}
            isOwnPost={account ? account.id === post.author.id : post.author.id === "alex.morgan"}
            comments={commentsByPost[post.id] ?? []}
            onLike={() => toggleLike(post.repostOfPostId ?? post.id)}
            onFollow={() => toggleFollow(post.author.id)}
            onComment={(text) => addComment(post.repostOfPostId ?? post.id, text)}
            onRepost={() => toggleRepost(post.repostOfPostId ?? post.id)}
            onShare={share}
            onSave={() => toggleSave(post.repostOfPostId ?? post.id)}
            onReport={() => setModerationTarget(post.author.id)}
            onAboutAccount={() => setNotice(`Compte @${post.author.username} · ${post.rank} · ${post.role} · ${post.author.winRate}% de victoires.`)}
            onAboutPost={() => setNotice(`${post.kind} · publiée ${post.createdAt} · ${post.likes} j’aime.`)}
            onOpen={() => setNotice("Vous consultez déjà cette publication.")}
            onOpenProfile={account ? () => router.push({
              pathname: "/[username]",
              params: { username: post.author.username },
            }) : undefined}
            onCopyLink={copyLink}
            onDelete={removePost}
            onArchive={archivePublication}
            mediaMaxHeight={460}
          />
        ) : (
          <View style={styles.missing}>
            <Text style={styles.missingText}>Cette publication n’est plus disponible.</Text>
          </View>
        )}
      </Page>
      <ModerationSheet
        username={moderationTarget}
        visible={moderationTarget !== null}
        onClose={() => setModerationTarget(null)}
        onBlock={(username) => {
          blockPlayer(username);
          setModerationTarget(null);
          router.back();
        }}
        onReport={(username, reason) => {
          reportPlayer(username, reason);
          setModerationTarget(null);
          setNotice(`Signalement de ${username} enregistré sur cet appareil.`);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  topBar: { width: "100%", minHeight: 54, flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 4, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  backButton: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "#2c333f", borderRadius: 10, backgroundColor: "#161a20", paddingHorizontal: 11 },
  backText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  topBarTitle: { flex: 1, gap: 2 },
  topBarKicker: { color: theme.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1.2 },
  topBarHeading: { color: theme.text, fontSize: 16, fontWeight: "700" },
  shareButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#2c333f", borderRadius: 10, backgroundColor: "#161a20" },
  pressed: { opacity: 0.72 },
  missing: { borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.surface, padding: 18 },
  missingText: { color: theme.muted, fontSize: 11 },
});
