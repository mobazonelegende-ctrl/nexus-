import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { VideoView, useVideoPlayer } from "expo-video";
import type { LayoutChangeEvent } from "react-native";
import { useNexus, type Post } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const GRID_GAP = 4;
const GRID_PADDING = 16;
type PersistentMediaPost = Post & { mediaUri: string; mediaKind: "image" | "video" };

function normalize(value: string) {
  return value.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function hasPersistentMedia(post: Post): post is PersistentMediaPost {
  return Boolean(
    !post.mediaUnavailable
    && post.mediaKind
    && post.mediaUri?.startsWith("https://"),
  );
}

function MediaPreview({ post }: { post: PersistentMediaPost }) {
  if (post.mediaKind === "video") return <VideoPreview uri={post.mediaUri} />;

  return <ImagePreview post={post} />;
}

function ImagePreview({ post }: { post: PersistentMediaPost }) {
  const [failed, setFailed] = useState(false);
  if (post.mediaKind !== "image") return null;

  if (failed) {
    return (
      <View style={[styles.mediaFallback, styles.media]}>
        <Text numberOfLines={1} style={styles.fallbackAuthor}>@{post.author.username}</Text>
        <Text numberOfLines={3} style={styles.fallbackCaption}>{post.caption}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: post.mediaUri }}
      style={styles.media}
      resizeMode="cover"
      onError={() => setFailed(true)}
      accessibilityLabel={`${post.author.username} : ${post.caption}`}
    />
  );
}

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.muted = true;
  });

  return (
    <VideoView
      player={player}
      style={styles.media}
      contentFit="cover"
      nativeControls={false}
      playsInline
    />
  );
}

export default function ExploreScreen() {
  const router = useRouter();
  const { posts, blockedPlayers } = useNexus();
  const [query, setQuery] = useState("");
  const [gridWidth, setGridWidth] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const normalizedQuery = normalize(query.trim());
  const tileWidth = Math.max(0, (gridWidth - GRID_PADDING * 2 - GRID_GAP * 2) / 3);

  const mediaPosts = useMemo(
    () => posts.filter(hasPersistentMedia).filter((post) => !blockedPlayers.has(post.author.id)),
    [posts, blockedPlayers],
  );
  const matches = useMemo(() => mediaPosts.filter((post) => {
    if (!normalizedQuery) return true;

    const searchableText = normalize([
      post.caption,
      post.author.username,
      post.kind,
      post.mediaKind,
      post.role,
      `#${post.role.replace(/\s+/g, "")}`,
      `#${post.kind}`,
      post.rank,
      post.hero,
      post.buildItems,
    ].filter(Boolean).join(" "));
    return searchableText.includes(normalizedQuery);
  }), [mediaPosts, normalizedQuery]);

  function measureGrid(event: LayoutChangeEvent) {
    setGridWidth(event.nativeEvent.layout.width);
  }

  function openPost(post: Post) {
    if (post.mediaKind === "video") {
      router.push({ pathname: "/videos", params: { videoId: post.id } });
      return;
    }
    router.push({ pathname: "/post/[id]", params: { id: post.id } });
  }

  return (
    <View style={styles.screen}>
      <View style={styles.searchArea}>
        <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
          <Ionicons name="search-outline" size={19} color={theme.muted} />
          <TextInput
            accessibilityLabel="Rechercher"
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Rechercher"
            placeholderTextColor={theme.muted}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Effacer la recherche"
              onPress={() => setQuery("")}
              hitSlop={8}
              style={styles.clearButton}
            >
              <Ionicons name="close-circle" size={17} color={theme.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.gridContainer} onLayout={measureGrid}>
        <FlatList
          data={matches}
          keyExtractor={(post) => post.id}
          numColumns={3}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.author.username}, ${item.caption}`}
              onPress={() => openPost(item)}
              style={[
                styles.tile,
                { width: tileWidth, height: tileWidth * 4 / 3 },
              ]}
            >
              <MediaPreview post={item} />
              {item.mediaKind === "video" ? (
                <View style={styles.videoBadge}>
                  <Ionicons name="play" size={9} color={theme.white} />
                </View>
              ) : null}
            </Pressable>
          )}
          ListEmptyComponent={(
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {normalizedQuery ? "Aucun résultat" : "Aucun média pour le moment"}
              </Text>
              <Text style={styles.emptyText}>
                {normalizedQuery
                  ? "Essayez un autre créateur, titre ou tag."
                  : "Les publications avec photo et vidéo apparaîtront ici."}
              </Text>
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: theme.background },
  searchArea: { width: "100%", alignItems: "center", paddingHorizontal: 16, paddingTop: 22, paddingBottom: 18 },
  searchBar: {
    width: "100%",
    maxWidth: 576,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 24,
    backgroundColor: "#252a2e",
    paddingHorizontal: 15,
  },
  searchBarFocused: { borderColor: "#586168", backgroundColor: "#292e32" },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: theme.text,
    fontSize: 13,
    paddingVertical: 10,
    outlineWidth: 0,
  },
  clearButton: { width: 24, height: 28, alignItems: "center", justifyContent: "center" },
  gridContainer: { flex: 1, minHeight: 0, width: "100%", maxWidth: 1024, alignSelf: "center" },
  gridContent: { flexGrow: 1, paddingHorizontal: GRID_PADDING, paddingBottom: 18 },
  gridRow: { gap: GRID_GAP, marginBottom: GRID_GAP },
  tile: { position: "relative", overflow: "hidden", borderRadius: 3, backgroundColor: theme.surfaceRaised },
  media: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  mediaFallback: { justifyContent: "flex-end", gap: 5, backgroundColor: "#252a2e", padding: 10 },
  fallbackAuthor: { color: theme.text, fontSize: 10, fontWeight: "700" },
  fallbackCaption: { color: "#d1d5d6", fontSize: 9, lineHeight: 13 },
  videoBadge: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ffffffcc",
    borderRadius: 12,
    backgroundColor: "#00000055",
  },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 28 },
  emptyTitle: { color: theme.text, fontSize: 14, fontWeight: "700", textAlign: "center" },
  emptyText: { color: theme.muted, fontSize: 11, lineHeight: 17, textAlign: "center" },
});
