import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as ExpoLinking from "expo-linking";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import type { ComponentProps } from "react";
import type { LayoutChangeEvent } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useVideoPlayer, VideoView } from "expo-video";
import { Avatar, CommentsSheet, ModerationSheet } from "../../components/NexusUI";
import { useNexus, type Post } from "../../context/NexusContext";
import { usePersonalProfile } from "../../context/PersonalProfileContext";
import { theme } from "../../constants/theme";

type VideoAction = {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  count?: number;
  selected?: boolean;
  onPress: () => void;
};

export default function VideosScreen() {
  const router = useRouter();
  const { videoId: routeVideoId } = useLocalSearchParams<{ videoId?: string }>();
  const { width } = useWindowDimensions();
  const { profile } = usePersonalProfile();
  const {
    posts,
    blockedPlayers,
    likedPosts,
    savedPosts,
    repostedPosts,
    followedPlayers,
    commentsByPost,
    account,
    toggleLike,
    toggleSave,
    toggleRepost,
    toggleFollow,
    addComment,
    blockPlayer,
    reportPlayer,
  } = useNexus();
  const videos = posts.filter((post) =>
    post.mediaKind === "video" && Boolean(post.mediaUri) && !blockedPlayers.has(post.author.id),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [moderationTarget, setModerationTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [shareCounts, setShareCounts] = useState<Record<string, number>>({});
  const [readerSize, setReaderSize] = useState({ width: 0, height: 0 });
  const lastRouteVideoId = useRef<string | null>(null);
  const pendingVideoId = useRef(typeof routeVideoId === "string" ? routeVideoId : null);
  const post = videos[activeIndex];
  const desktop = width >= 760;
  const playerHeight = Math.max(0, readerSize.height - 16);
  const playerWidth = Math.max(
    0,
    Math.min(
      playerHeight * 9 / 16,
      readerSize.width - 64,
      desktop ? 460 : readerSize.width - 60,
    ),
  );
  const originalPostId = post?.repostOfPostId ?? post?.id;
  const comments = originalPostId ? commentsByPost[originalPostId] ?? [] : [];
  const isOwnPost = Boolean(post && (account ? account.id === post.author.id : post.author.username === profile.username));

  useEffect(() => {
    if (activeIndex >= videos.length) setActiveIndex(Math.max(0, videos.length - 1));
  }, [activeIndex, videos.length]);

  useEffect(() => {
    if (typeof routeVideoId === "string" && routeVideoId !== lastRouteVideoId.current) {
      lastRouteVideoId.current = routeVideoId;
      pendingVideoId.current = routeVideoId;
    }
    if (!pendingVideoId.current) return;
    const index = videos.findIndex((video) => video.id === pendingVideoId.current);
    if (index < 0) return;
    setActiveIndex(index);
    pendingVideoId.current = null;
  }, [routeVideoId, videos]);

  function moveVideo(direction: -1 | 1) {
    if (videos.length < 2) return;
    const nextIndex = (activeIndex + direction + videos.length) % videos.length;
    const nextPost = videos[nextIndex];
    setActiveIndex(nextIndex);
    if (nextPost) router.setParams({ videoId: nextPost.id });
    setMuted(true);
    setMenuVisible(false);
    setCommentsVisible(false);
  }

  function measureReader(event: LayoutChangeEvent) {
    const { width: readerWidth, height: readerHeight } = event.nativeEvent.layout;
    setReaderSize({ width: readerWidth, height: readerHeight });
  }

  function postUrl(item: Post) {
    const path = `/videos?videoId=${encodeURIComponent(item.id)}`;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return ExpoLinking.createURL("/videos", { queryParams: { videoId: item.id } });
  }

  async function sharePost() {
    if (!post) return;
    const url = postUrl(post);
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `NEXUS · ${post.author.username}`, text: post.caption, url });
      } else if (Platform.OS !== "web") {
        const result = await Share.share({ title: `NEXUS · ${post.author.username}`, message: `${post.caption}\n${url}`, url });
        if (result.action === Share.dismissedAction) return;
      } else {
        await Clipboard.setStringAsync(url);
        setNotice("Le lien de la vidéo a été copié : le partage système n’est pas disponible.");
      }
      setShareCounts((current) => ({ ...current, [post.id]: (current[post.id] ?? 0) + 1 }));
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setNotice(error instanceof Error ? `Impossible de partager : ${error.message}` : "Impossible de partager la vidéo.");
    }
  }

  async function copyPostLink() {
    if (!post) return;
    try {
      const url = postUrl(post);
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          const copied = await Clipboard.setStringAsync(url);
          if (!copied) throw new Error("Le navigateur a refusé la copie.");
        }
      } else {
        const copied = await Clipboard.setStringAsync(url);
        if (!copied) throw new Error("Le navigateur a refusé la copie.");
      }
      setNotice("Lien de la vidéo copié.");
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible de copier le lien : ${error.message}` : "Impossible de copier le lien.");
    }
  }

  function openPost() {
    if (!post) return;
    router.push({ pathname: "/post/[id]", params: { id: originalPostId ?? post.id } });
  }

  if (!post) {
    return (
      <View style={styles.screen}>
        <View style={styles.emptyState}>
          <Ionicons name="play-circle-outline" size={42} color={theme.muted} />
          <Text style={styles.emptyTitle}>Aucune vidéo pour le moment</Text>
          <Text style={styles.emptyText}>Publiez une vidéo pour la voir ici.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push("/publish")} style={styles.publishButton}>
            <Text style={styles.publishButtonText}>Publier une vidéo</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const actionPostId = originalPostId ?? post.id;
  const actionPost = posts.find((item) => item.id === actionPostId) ?? post;
  const actions: VideoAction[] = [
    {
      label: "J’aime",
      icon: likedPosts.has(actionPostId) ? "heart" : "heart-outline",
      count: actionPost.likes,
      selected: likedPosts.has(actionPostId),
      onPress: () => toggleLike(actionPostId),
    },
    {
      label: "Commenter",
      icon: "chatbubble-outline",
      count: comments.length,
      onPress: () => setCommentsVisible(true),
    },
    {
      label: "Reposter",
      icon: repostedPosts.has(actionPostId) ? "repeat" : "repeat-outline",
      count: actionPost.reposts,
      selected: repostedPosts.has(actionPostId),
      onPress: () => toggleRepost(actionPostId),
    },
    {
      label: "Partager",
      icon: "paper-plane-outline",
      count: shareCounts[post.id] ?? 0,
      onPress: () => void sharePost(),
    },
    {
      label: savedPosts.has(actionPostId) ? "Retirer des favoris" : "Enregistrer dans les favoris",
      icon: savedPosts.has(actionPostId) ? "bookmark" : "bookmark-outline",
      count: savedPosts.has(actionPostId) ? 1 : 0,
      selected: savedPosts.has(actionPostId),
      onPress: () => toggleSave(actionPostId),
    },
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </Pressable>
        <Text style={styles.topBarTitle}>Vidéos</Text>
        <View style={styles.topBarSpacer} />
      </View>

      <View style={styles.reader} onLayout={measureReader}>
        <View style={[styles.playerRow, { height: playerHeight }]}>
          <View style={[styles.videoFrame, { width: playerWidth, height: playerWidth * 16 / 9 }]}>
            <ReelPlayer uri={post.mediaUri!} muted={muted} />
            <View pointerEvents="none" style={styles.videoShade} />
            <View style={styles.creatorInfo}>
              <View style={styles.creatorRow}>
                <Avatar uri={post.author.avatar} size={38} />
                <Text numberOfLines={1} style={styles.creatorName}>@{post.author.username}</Text>
                {!isOwnPost ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={followedPlayers.has(post.author.id) ? `Ne plus suivre ${post.author.username}` : `Suivre ${post.author.username}`}
                    accessibilityState={{ selected: followedPlayers.has(post.author.id) }}
                    onPress={() => toggleFollow(post.author.id)}
                    style={styles.followButton}
                  >
                    <Text style={styles.followText}>{followedPlayers.has(post.author.id) ? "Suivi" : "Suivre"}</Text>
                  </Pressable>
                ) : null}
              </View>
              <Text numberOfLines={3} style={styles.caption}>{post.caption}</Text>
              <Text numberOfLines={1} style={styles.hashtags}>#{post.role.replace(/\s/g, "")} #NEXUS</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={muted ? "Activer le son" : "Couper le son"}
              accessibilityState={{ selected: !muted }}
              onPress={() => setMuted((current) => !current)}
              style={styles.muteButton}
            >
              <Ionicons name={muted ? "volume-mute" : "volume-high"} size={19} color={theme.white} />
            </Pressable>
          </View>

          <View style={styles.actionRail}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Vidéo précédente"
              onPress={() => moveVideo(-1)}
              disabled={videos.length < 2}
              style={[styles.arrowButton, videos.length < 2 && styles.disabled]}
            >
              <Ionicons name="chevron-up" size={21} color={theme.white} />
            </Pressable>
            {actions.map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                accessibilityState={{ selected: action.selected }}
                onPress={action.onPress}
                style={styles.actionButton}
              >
                <Ionicons
                  name={action.icon}
                  size={22}
                  color={action.selected ? "#f16d80" : theme.white}
                />
                {action.count !== undefined ? <Text style={styles.actionCount}>{action.count}</Text> : null}
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Plus d’options"
              onPress={() => setMenuVisible(true)}
              style={styles.actionButton}
            >
              <Ionicons name="ellipsis-horizontal" size={22} color={theme.white} />
            </Pressable>
            <View
              accessible
              accessibilityLabel={`Pochette audio de ${post.author.username}`}
              style={styles.audioArtwork}
            >
              <Image source={{ uri: post.author.avatar }} style={styles.audioImage} />
              <Ionicons name="musical-notes" size={12} color={theme.white} style={styles.audioIcon} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Vidéo suivante"
              onPress={() => moveVideo(1)}
              disabled={videos.length < 2}
              style={[styles.arrowButton, videos.length < 2 && styles.disabled]}
            >
              <Ionicons name="chevron-down" size={21} color={theme.white} />
            </Pressable>
          </View>
        </View>
      </View>

      {notice ? (
        <Pressable accessibilityRole="button" onPress={() => setNotice("")} style={styles.notice}>
          <Text style={styles.noticeText}>{notice}  ×</Text>
        </Pressable>
      ) : null}

      <Modal
        transparent
        animationType="fade"
        visible={menuVisible}
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.menuOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer le menu"
            onPress={() => setMenuVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.menu}>
            <MenuItem label="Signaler" danger onPress={() => {
              setMenuVisible(false);
              setModerationTarget(post.author.id);
            }} />
            <MenuItem label="Accéder à la publication" onPress={() => {
              setMenuVisible(false);
              openPost();
            }} />
            <MenuItem label="Partager sur…" onPress={() => {
              setMenuVisible(false);
              void sharePost();
            }} />
            <MenuItem label="Copier le lien" onPress={() => {
              setMenuVisible(false);
              void copyPostLink();
            }} />
            <MenuItem label="À propos de ce compte" onPress={() => {
              setMenuVisible(false);
              router.push({
                pathname: "/profile",
                params: { username: post.author.username },
              });
            }} />
          </View>
        </View>
      </Modal>

      <CommentsSheet
        visible={commentsVisible}
        comments={comments}
        allowComments={post.commentsEnabled !== false}
        onClose={() => setCommentsVisible(false)}
        onSubmit={(text) => addComment(actionPostId, text)}
      />
      <ModerationSheet
        username={moderationTarget}
        visible={moderationTarget !== null}
        onClose={() => setModerationTarget(null)}
        onBlock={(username) => {
          blockPlayer(username);
          setModerationTarget(null);
          setNotice(`@${post.author.username} a été bloqué.`);
        }}
        onReport={(username, reason) => {
          reportPlayer(username, reason);
          setModerationTarget(null);
          setNotice(`Le signalement de @${post.author.username} a été enregistré.`);
        }}
      />
    </View>
  );
}

function ReelPlayer({ uri, muted }: { uri: string; muted: boolean }) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.loop = true;
    videoPlayer.muted = true;
    videoPlayer.play();
  });

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
      playsInline
      allowsVideoFrameAnalysis={false}
    />
  );
}

function MenuItem({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.menuItem}>
      <Text style={[styles.menuItemText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#050608" },
  topBar: { height: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14 },
  backButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  topBarTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  topBarSpacer: { flex: 1 },
  reader: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 8 },
  playerRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  videoFrame: { position: "relative", overflow: "hidden", borderRadius: 16, backgroundColor: "#121416" },
  videoShade: { ...StyleSheet.absoluteFill, backgroundColor: "#00000012" },
  creatorInfo: { position: "absolute", left: 14, right: 58, bottom: 14, gap: 8 },
  creatorRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  creatorName: { flexShrink: 1, color: theme.white, fontSize: 12, fontWeight: "700" },
  followButton: { minHeight: 30, justifyContent: "center", borderWidth: 1, borderColor: "#ffffffaa", borderRadius: 8, paddingHorizontal: 10 },
  followText: { color: theme.white, fontSize: 10, fontWeight: "700" },
  caption: { color: theme.white, fontSize: 11, lineHeight: 16, textShadowColor: "#000", textShadowRadius: 5 },
  hashtags: { color: "#e5e5e5", fontSize: 10, fontWeight: "600", textShadowColor: "#000", textShadowRadius: 5 },
  muteButton: { position: "absolute", right: 12, bottom: 14, width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: "#0009" },
  actionRail: { width: 48, height: "94%", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 },
  arrowButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: "#ffffff1c" },
  actionButton: { minWidth: 42, minHeight: 42, alignItems: "center", justifyContent: "center", gap: 2 },
  actionCount: { color: theme.white, fontSize: 9, fontWeight: "600" },
  audioArtwork: { width: 38, height: 38, overflow: "hidden", borderWidth: 1, borderColor: "#ffffffaa", borderRadius: 7, backgroundColor: theme.surfaceRaised },
  audioImage: { width: "100%", height: "100%" },
  audioIcon: { position: "absolute", right: 2, bottom: 2, textShadowColor: "#000", textShadowRadius: 4 },
  disabled: { opacity: 0.35 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 24 },
  emptyTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 12, textAlign: "center" },
  publishButton: { minHeight: 40, justifyContent: "center", marginTop: 6, borderRadius: 9, backgroundColor: "#7452d6", paddingHorizontal: 16 },
  publishButtonText: { color: theme.white, fontSize: 11, fontWeight: "700" },
  notice: { position: "absolute", zIndex: 5, top: 52, left: 14, right: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.surfaceRaised, padding: 11 },
  noticeText: { color: theme.text, fontSize: 11, lineHeight: 16 },
  menuOverlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0009", padding: 24 },
  menu: { width: "100%", maxWidth: 340, overflow: "hidden", borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: "#171a1f", paddingVertical: 6 },
  menuItem: { minHeight: 48, justifyContent: "center", paddingHorizontal: 18 },
  menuItemText: { color: theme.text, fontSize: 13, fontWeight: "500" },
  dangerText: { color: "#ff6978" },
});
