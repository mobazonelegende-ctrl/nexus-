import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ExpoLinking from "expo-linking";
import * as Clipboard from "expo-clipboard";
import { Platform, Share, StyleSheet, Text, View } from "react-native";
import {
  ModerationSheet,
  Notice,
  Page,
  PageHeading,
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

  return (
    <>
      <Page>
        <PageHeading eyebrow="FIL DE LA COMMUNAUTÉ" title="Publication." subtitle="Une publication partagée avec les joueurs NEXUS." />
        {notice ? <Notice>{notice}</Notice> : null}
        {post ? (
          <PostCard
            post={post}
            liked={likedPosts.has(post.id)}
            saved={savedPosts.has(post.id)}
            reposted={repostedPosts.has(post.repostOfPostId ?? post.id)}
            followed={followedPlayers.has(post.author.id)}
            isOwnPost={account ? account.id === post.author.id : post.author.id === "alex.morgan"}
            comments={commentsByPost[post.id] ?? []}
            onLike={() => toggleLike(post.id)}
            onFollow={() => toggleFollow(post.author.id)}
            onComment={(text) => addComment(post.id, text)}
            onRepost={() => toggleRepost(post.repostOfPostId ?? post.id)}
            onShare={share}
            onSave={() => toggleSave(post.id)}
            onReport={() => setModerationTarget(post.author.id)}
            onAboutAccount={() => setNotice(`Compte @${post.author.username} · ${post.rank} · ${post.role} · ${post.author.winRate}% de victoires.`)}
            onAboutPost={() => setNotice(`${post.kind} · publiée ${post.createdAt} · ${post.likes} j’aime.`)}
            onOpen={() => setNotice("Vous consultez déjà cette publication.")}
            onCopyLink={copyLink}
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
  missing: { borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.surface, padding: 18 },
  missingText: { color: theme.muted, fontSize: 11 },
});
