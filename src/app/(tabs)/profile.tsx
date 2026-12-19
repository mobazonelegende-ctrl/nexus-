import { useCallback, useEffect, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Alert, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { VideoView, useVideoPlayer } from "expo-video";
import { Avatar, Page } from "../../components/NexusUI";
import { useNexus } from "../../context/NexusContext";
import { getWebsiteUrl, usePersonalProfile, type Highlight, type HighlightItem } from "../../context/PersonalProfileContext";
import { theme } from "../../constants/theme";
import { apiRequest } from "../../lib/api";
import { uploadMedia } from "../../lib/mediaUpload";

type PublicProfile = {
  post_count: number;
  followers_count: number;
  following_count: number;
  note_text: string | null;
  note_updated_at: string | null;
  note_expires_at: string | null;
};

type PublicNote = {
  note_text: string | null;
  note_updated_at: string | null;
  note_expires_at: string | null;
};

const profileTabs = [
  { id: "posts", label: "Publications", icon: "grid-outline" },
  { id: "videos", label: "Vidéos", icon: "play-circle-outline" },
  { id: "favorites", label: "Favoris", icon: "bookmark-outline" },
  { id: "reposts", label: "Reposts", icon: "repeat-outline" },
  { id: "tagged", label: "Identifications", icon: "person-outline" },
] as const;

type ProfileTab = (typeof profileTabs)[number]["id"];

export default function ProfileScreen() {
  const { posts, players, followedPlayers, savedPosts, repostedPosts, account, apiConfigured, sessionToken } = useNexus();
  const { profile, updateHighlights, loaded: profileLoaded } = usePersonalProfile();
  const { width } = useWindowDimensions();
  const { username: requestedUsername } = useLocalSearchParams<{ username?: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState("");
  const [creatorVisible, setCreatorVisible] = useState(false);
  const [creatorStep, setCreatorStep] = useState(1);
  const [highlightTitle, setHighlightTitle] = useState("");
  const [highlightPhotos, setHighlightPhotos] = useState<HighlightItem[]>([]);
  const [highlightCoverId, setHighlightCoverId] = useState("");
  const [highlightBusy, setHighlightBusy] = useState(false);
  const [highlightNotice, setHighlightNotice] = useState("");
  const [viewerHighlightId, setViewerHighlightId] = useState<string | null>(null);
  const [viewerItemIndex, setViewerItemIndex] = useState(0);
  const [viewerProgress, setViewerProgress] = useState(0);
  const [viewerPaused, setViewerPaused] = useState(false);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [viewerMenuVisible, setViewerMenuVisible] = useState(false);
  const [editHighlightId, setEditHighlightId] = useState<string | null>(null);
  const [editHighlightTitle, setEditHighlightTitle] = useState("");
  const [editHighlightCoverId, setEditHighlightCoverId] = useState("");
  const ownUsername = account?.username ?? profile.username;
  const username = requestedUsername?.trim() || ownUsername;
  const isOwnProfile = username.toLowerCase() === ownUsername.toLowerCase();
  const relationUsername = username;
  const targetPlayer = isOwnProfile
    ? undefined
    : players.find((player) => player.username.toLowerCase() === username.toLowerCase())
      ?? posts.find((post) => post.author.username.toLowerCase() === username.toLowerCase())?.author;
  const displayAvatar = isOwnProfile
    ? profile.photoUri
    : targetPlayer?.avatar ?? "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80";
  const websiteLinks = (isOwnProfile ? [profile.website, profile.website2, profile.website3] : [])
    .flatMap((website) => {
      const url = getWebsiteUrl(website);
      return url ? [{ url, label: new URL(url).hostname }] : [];
    });
  const myPosts = posts.filter((post) => post.author.username.toLowerCase() === username.toLowerCase());
  const repostsByOriginalId = new Map<string, (typeof posts)[number]>();
  for (const post of posts) {
    const originalId = post.repostOfPostId ?? post.id;
    const isCurrentUserRepost = post.repostedBy?.toLowerCase() === username.toLowerCase()
      || (isOwnProfile && (post.repostedBy === "Vous"
        || Boolean(post.repostOfPostId && repostedPosts.has(originalId))));
    if (isCurrentUserRepost) {
      repostsByOriginalId.set(originalId, post);
    }
  }
  const reposts = [...repostsByOriginalId.values()];
  const favoritesByOriginalId = new Map<string, (typeof posts)[number]>();
  for (const post of posts) {
    const originalId = post.repostOfPostId ?? post.id;
    if (!isOwnProfile || !savedPosts.has(originalId)) continue;
    const current = favoritesByOriginalId.get(originalId);
    if (!current || !post.repostOfPostId) favoritesByOriginalId.set(originalId, post);
  }
  const favoritePosts = [...favoritesByOriginalId.values()];
  const visiblePosts = activeTab === "posts"
    ? myPosts
    : activeTab === "videos"
      ? myPosts.filter((post) => post.mediaKind === "video")
      : activeTab === "favorites"
        ? favoritePosts
        : activeTab === "reposts"
          ? reposts
          : [];
  const visibleProfileTabs = profileTabs.filter((tab) => isOwnProfile || tab.id !== "favorites");
  const avatarSize = width >= 600 ? 150 : 88;
  const activeHighlight = isOwnProfile
    ? profile.highlights.find((item) => item.id === viewerHighlightId) ?? null
    : null;
  const activeHighlightItem = activeHighlight?.items[viewerItemIndex] ?? null;
  const advanceHighlight = useCallback(() => {
    if (!activeHighlight) return;
    if (viewerItemIndex + 1 < activeHighlight.items.length) {
      setViewerItemIndex(viewerItemIndex + 1);
      setViewerProgress(0);
    } else {
      setViewerHighlightId(null);
      setViewerProgress(0);
    }
  }, [activeHighlight, viewerItemIndex]);
  const updateViewerProgress = useCallback((progress: number) => {
    setViewerProgress(progress * 5000);
  }, []);

  useEffect(() => {
    setActiveTab("posts");
    setPublicProfile(null);
    setProfileLoadError("");
    setNoteModalVisible(false);
    setCreatorVisible(false);
    setViewerHighlightId(null);
    setViewerMenuVisible(false);
    setEditHighlightId(null);
  }, [username]);

  useEffect(() => {
    if (!isOwnProfile || !profileLoaded || !sessionToken) return;
    let active = true;
    apiRequest<{ highlights: Highlight[] }>("/api/me/highlights", sessionToken)
      .then(async ({ highlights }) => {
        if (!active) return;
        if (highlights.length) {
          updateHighlights(highlights);
          return;
        }
        const localHighlights = profile.highlights;
        if (localHighlights.length && localHighlights.every((highlight) =>
          highlight.items.every((item) => item.url.startsWith("https://")),
        )) {
          await apiRequest("/api/me/highlights", sessionToken, {
            method: "PUT",
            body: JSON.stringify({ highlights: localHighlights }),
          });
        }
      })
      .catch((error: unknown) => {
        if (active) setHighlightNotice(error instanceof Error ? error.message : "Impossible de synchroniser les contenus à la une.");
      });
    return () => {
      active = false;
    };
  }, [isOwnProfile, profileLoaded, sessionToken]);

  useEffect(() => {
    if (!activeHighlight || !activeHighlightItem || activeHighlightItem.type === "video" || viewerPaused || viewerMenuVisible || editHighlightId) return;
    const timer = setInterval(() => {
      setViewerProgress((current) => Math.min(5000, current + 100));
    }, 100);
    return () => clearInterval(timer);
  }, [activeHighlight, activeHighlightItem, editHighlightId, viewerItemIndex, viewerMenuVisible, viewerPaused]);

  useEffect(() => {
    if (!activeHighlight || viewerProgress < 5000 || viewerPaused || viewerMenuVisible || editHighlightId) return;
    if (viewerItemIndex + 1 < activeHighlight.items.length) {
      setViewerItemIndex((index) => index + 1);
      setViewerProgress(0);
    } else {
      setViewerHighlightId(null);
      setViewerProgress(0);
    }
  }, [activeHighlight, editHighlightId, viewerItemIndex, viewerMenuVisible, viewerPaused, viewerProgress]);

  useFocusEffect(useCallback(() => {
    if (!apiConfigured || (isOwnProfile && !account)) {
      setPublicProfile(null);
      setProfileLoadError("");
      return;
    }
    let active = true;
    apiRequest<{ profile: PublicProfile }>(`/api/users/${encodeURIComponent(relationUsername)}`, sessionToken)
      .then(({ profile: result }) => {
        if (active) {
          setPublicProfile(result);
          setProfileLoadError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPublicProfile(null);
          setProfileLoadError(error instanceof Error ? error.message : "Impossible de charger les statistiques du profil.");
        }
      });
    return () => {
      active = false;
    };
  }, [apiConfigured, account, isOwnProfile, relationUsername, sessionToken]));

  function openNoteModal() {
    setNoteDraft(publicProfile?.note_text ?? "");
    setNoteError("");
    setNoteModalVisible(true);
  }

  async function saveNote() {
    if (!sessionToken) {
      setNoteError("Connectez-vous pour publier une remarque visible par tous.");
      return;
    }
    setNoteSaving(true);
    setNoteError("");
    try {
      const { note } = await apiRequest<{ note: PublicNote }>("/api/me/note", sessionToken, {
        method: "PUT",
        body: JSON.stringify({ text: noteDraft.trim() }),
      });
      setPublicProfile((current) => ({
        post_count: current?.post_count ?? myPosts.length,
        followers_count: current?.followers_count ?? 0,
        following_count: current?.following_count ?? followedPlayers.size,
        ...current,
        note_text: note.note_text,
        note_updated_at: note.note_updated_at,
        note_expires_at: note.note_expires_at,
      }));
      setNoteModalVisible(false);
    } catch (error) {
      setNoteError(error instanceof Error ? error.message : "Impossible d’enregistrer la remarque.");
    } finally {
      setNoteSaving(false);
    }
  }

  function openWebsite(url: string) {
    void Linking.openURL(url).catch((error: unknown) => {
      Alert.alert(
        "Lien non disponible",
        error instanceof Error ? error.message : "Impossible d’ouvrir ce site Web.",
      );
    });
  }

  function makeId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async function persistHighlights(highlights: Highlight[]) {
    updateHighlights(highlights);
    if (!sessionToken) return;
    try {
      if (highlights.some((highlight) => highlight.items.some((item) => !item.url.startsWith("https://")))) {
        return;
      }
      await apiRequest("/api/me/highlights", sessionToken, {
        method: "PUT",
        body: JSON.stringify({ highlights }),
      });
      setHighlightNotice("");
    } catch (error) {
      setHighlightNotice(error instanceof Error
        ? `Enregistré sur cet appareil, mais synchronisation impossible : ${error.message}`
        : "Enregistré sur cet appareil, mais synchronisation impossible.");
    }
  }

  function openHighlightCreator() {
    setCreatorStep(1);
    setHighlightTitle("");
    setHighlightPhotos([]);
    setHighlightCoverId("");
    setHighlightNotice("");
    setCreatorVisible(true);
  }

  async function pickHighlightPhotos(existingPhotos: HighlightItem[] = []) {
    setHighlightNotice("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setHighlightNotice("Autorisez l’accès à votre galerie pour choisir des médias.");
        return [];
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: true,
        quality: 0.65,
        base64: true,
      });
      if (result.canceled || !result.assets.length) return [];
      if (existingPhotos.length + result.assets.length > 20) {
        throw new Error("Un contenu à la une peut contenir au maximum 20 médias.");
      }
      const newItems: HighlightItem[] = [];
      let localStorageSize = JSON.stringify(profile.highlights).length
        + JSON.stringify(existingPhotos).length;
      for (const asset of result.assets) {
        const type: HighlightItem["type"] = asset.type === "video" || asset.mimeType?.startsWith("video/")
          ? "video"
          : "image";
        if (type === "video" && !sessionToken) {
          throw new Error("Connectez-vous pour ajouter une vidéo et la conserver dans le cloud.");
        }
        const url = sessionToken
          ? await uploadMedia(asset.uri, type, sessionToken)
          : type === "image" && asset.base64
            ? `data:image/jpeg;base64,${asset.base64}`
            : "";
        if (!url) throw new Error("Impossible de préparer un média persistant.");
        localStorageSize += url.length;
        if (!sessionToken && localStorageSize > 4_000_000) {
          throw new Error("Le stockage local est presque plein. Connectez-vous pour enregistrer les médias dans le cloud.");
        }
        newItems.push({
          id: makeId(),
          url,
          type,
          createdAt: new Date().toISOString(),
        });
      }
      return newItems;
    } catch (error) {
      setHighlightNotice(error instanceof Error ? error.message : "Impossible d’ajouter ces médias.");
      return [];
    }
  }

  async function addPhotosToCreator() {
    setHighlightBusy(true);
    const additions = await pickHighlightPhotos(highlightPhotos);
    if (additions.length) {
      setHighlightPhotos((current) => [...current, ...additions]);
      if (!highlightCoverId) setHighlightCoverId(additions[0].id);
    }
    setHighlightBusy(false);
  }

  async function createHighlight() {
    if (!highlightTitle.trim() || !highlightPhotos.length || !highlightCoverId) return;
    setHighlightBusy(true);
    const highlight: Highlight = {
      id: makeId(),
      title: highlightTitle.trim(),
      coverId: highlightCoverId,
      items: highlightPhotos,
      createdAt: new Date().toISOString(),
    };
    await persistHighlights([highlight, ...profile.highlights]);
    setCreatorVisible(false);
    setViewerHighlightId(highlight.id);
    setViewerItemIndex(0);
    setViewerProgress(0);
    setHighlightBusy(false);
  }

  function startEditingHighlight(highlight: Highlight) {
    setEditHighlightId(highlight.id);
    setEditHighlightTitle(highlight.title);
    setEditHighlightCoverId(highlight.coverId);
    setViewerMenuVisible(false);
  }

  async function saveHighlightEdit() {
    if (!editHighlightId || !editHighlightTitle.trim()) return;
    const highlights = profile.highlights.map((highlight) => highlight.id === editHighlightId
      ? { ...highlight, title: editHighlightTitle.trim(), coverId: editHighlightCoverId }
      : highlight);
    await persistHighlights(highlights);
    setEditHighlightId(null);
  }

  async function addPhotosToHighlight() {
    if (!activeHighlight) return;
    setViewerMenuVisible(false);
    setHighlightBusy(true);
    const additions = await pickHighlightPhotos(activeHighlight.items);
    if (additions.length) {
      const updated = profile.highlights.map((highlight) => highlight.id === activeHighlight.id
        ? { ...highlight, items: [...highlight.items, ...additions] }
        : highlight);
      await persistHighlights(updated);
    }
    setHighlightBusy(false);
  }

  function confirmAction(title: string, message: string, action: () => void) {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) action();
      return;
    }
    Alert.alert(title, message, [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: action },
    ]);
  }

  async function deleteCurrentHighlightItem() {
    if (!activeHighlight || !activeHighlightItem) return;
    const remaining = activeHighlight.items.filter((item) => item.id !== activeHighlightItem.id);
    if (!remaining.length) {
      await persistHighlights(profile.highlights.filter((item) => item.id !== activeHighlight.id));
      setViewerHighlightId(null);
      return;
    }
    const nextHighlight = {
      ...activeHighlight,
      items: remaining,
      coverId: activeHighlight.coverId === activeHighlightItem.id ? remaining[0].id : activeHighlight.coverId,
    };
    await persistHighlights(profile.highlights.map((item) => item.id === activeHighlight.id ? nextHighlight : item));
    setViewerItemIndex(Math.min(viewerItemIndex, remaining.length - 1));
    setViewerProgress(0);
  }

  async function deleteHighlight() {
    if (!activeHighlight) return;
    await persistHighlights(profile.highlights.filter((item) => item.id !== activeHighlight.id));
    setViewerHighlightId(null);
    setViewerMenuVisible(false);
  }

  function showHighlightMenuAction(action: "about" | "stats" | "boost") {
    if (!activeHighlight) return;
    setViewerMenuVisible(false);
    const message = action === "about"
      ? `Contenu à la une du profil @${username}.`
      : action === "stats"
        ? `${activeHighlight.items.length} média${activeHighlight.items.length > 1 ? "s" : ""} dans ce contenu à la une.`
        : "La promotion payante n’est pas disponible dans NEXUS.";
    if (Platform.OS === "web" && typeof window !== "undefined") window.alert(message);
    else Alert.alert(action === "boost" ? "Booster la story" : "Contenu à la une", message);
  }

  return (
    <Page>
      <View style={styles.profile}>
        <View style={styles.profileHeader}>
          <View style={[styles.avatarColumn, { width: avatarSize }]}>
            {isOwnProfile ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Modifier la remarque publique"
                onPress={openNoteModal}
                style={styles.noteBubble}
              >
                <Text numberOfLines={2} style={styles.noteText}>{publicProfile?.note_text || "Remarque…"}</Text>
              </Pressable>
            ) : publicProfile?.note_text ? (
              <View style={styles.noteBubble}>
                <Text numberOfLines={2} style={styles.noteText}>{publicProfile.note_text}</Text>
              </View>
            ) : null}
            <Avatar uri={displayAvatar} size={avatarSize} />
          </View>
          <View style={styles.profileDetails}>
            <View style={styles.handleRow}>
              <Text numberOfLines={1} style={styles.handle}>@{username}</Text>
              {isOwnProfile ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Paramètres"
                  onPress={() => router.push("/settings")}
                  hitSlop={10}
                >
                  <Ionicons name="settings-outline" size={22} color={theme.text} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.name}>
              {isOwnProfile
                ? profile.displayName
                : targetPlayer
                  ? `${targetPlayer.rank} · ${targetPlayer.role}`
                  : "Profil public"}
            </Text>
            <View style={styles.stats}>
              <Stat
                value={String(publicProfile?.post_count ?? myPosts.length)}
                label="publications"
                onPress={() => setActiveTab("posts")}
              />
              <Stat
                value={String(publicProfile?.followers_count ?? 0)}
                label="followers"
                onPress={() => router.push({
                  pathname: "/[username]/relations",
                  params: { username: relationUsername, tab: "followers" },
                })}
              />
              <Stat
                value={String(publicProfile?.following_count ?? (isOwnProfile ? followedPlayers.size : 0))}
                label="suivi(e)s"
                onPress={() => router.push({
                  pathname: "/[username]/relations",
                  params: { username: relationUsername, tab: "following" },
                })}
              />
            </View>
            {profileLoadError ? <Text style={styles.profileError}>{profileLoadError}</Text> : null}
            {isOwnProfile && profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            {websiteLinks.map(({ url, label }, index) => (
              <Pressable
                key={`${url}-${index}`}
                accessibilityRole="link"
                accessibilityLabel={`Ouvrir ${label}`}
                onPress={() => openWebsite(url)}
                style={styles.profileLink}
              >
                <Ionicons name="link-outline" size={14} color={theme.text} />
                <Text numberOfLines={1} style={styles.profileLinkText}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {isOwnProfile ? (
          <View style={styles.profileActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/settings")}
              style={styles.profileAction}
            >
              <Text style={styles.profileActionText}>Modifier le profil</Text>
            </Pressable>
          </View>
        ) : null}

        {isOwnProfile ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.highlightsRow}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Créer un contenu à la une"
                onPress={openHighlightCreator}
                style={styles.highlight}
              >
                <View style={styles.highlightCircle}>
                  <Ionicons name="add" size={32} color={theme.muted} />
                </View>
                <Text style={styles.highlightLabel}>Nouveau</Text>
              </Pressable>
              {profile.highlights.map((highlight) => {
                const cover = highlight.items.find((item) => item.id === highlight.coverId) ?? highlight.items[0];
                return (
                  <Pressable
                    key={highlight.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Voir le contenu à la une ${highlight.title}`}
                    onPress={() => {
                      setViewerHighlightId(highlight.id);
                      setViewerItemIndex(0);
                      setViewerProgress(0);
                      setViewerPaused(false);
                      setViewerMuted(false);
                    }}
                    style={styles.highlight}
                  >
                    <View style={styles.highlightCircle}>
                      <HighlightThumbnail item={cover} mode="cover" />
                    </View>
                    <Text numberOfLines={1} style={styles.highlightLabel}>{highlight.title}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {highlightNotice ? <Text style={styles.highlightNotice}>{highlightNotice}</Text> : null}
          </>
        ) : null}

        <View style={styles.profileTabs}>
          {visibleProfileTabs.map((tab) => (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: activeTab === tab.id }}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.profileTab, activeTab === tab.id && styles.profileTabActive]}
            >
              <Ionicons
                name={tab.icon}
                size={21}
                color={activeTab === tab.id ? theme.text : theme.muted}
              />
            </Pressable>
          ))}
        </View>
        {visiblePosts.length ? (
          <View style={styles.postGrid}>
            {visiblePosts.map((post) => (
              <Pressable
                key={post.id}
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir la publication de ${post.author.username}`}
                onPress={() => router.push({ pathname: "/post/[id]", params: { id: post.repostOfPostId ?? post.id } })}
                style={styles.gridTile}
              >
                {post.mediaUri ? (
                  <Image source={{ uri: post.mediaUri }} style={styles.gridImage} resizeMode="cover" />
                ) : (
                  <View style={styles.gridPlaceholder}>
                    <Text numberOfLines={3} style={styles.gridPlaceholderText}>{post.hero ?? post.caption}</Text>
                  </View>
                )}
                {post.mediaKind === "video" ? (
                  <Ionicons name="play" size={18} color={theme.white} style={styles.tileIcon} />
                ) : null}
                {activeTab === "favorites" ? (
                  <View pointerEvents="none" style={styles.removeFavorite}>
                    <Ionicons name="bookmark" size={15} color={theme.white} />
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.emptyGrid}>
            <Ionicons name={activeTab === "favorites" ? "bookmark-outline" : "images-outline"} size={30} color={theme.muted} />
            <Text style={styles.emptyTitle}>
              {activeTab === "posts" && isOwnProfile ? "Votre fil commence ici." : "Aucun contenu pour le moment."}
            </Text>
            <Text style={styles.emptyText}>
              {activeTab === "posts" && isOwnProfile
                ? "Partagez un moment ou un build pour le retrouver sur votre profil."
                : "Les contenus de cet onglet apparaîtront ici."}
            </Text>
          </View>
        )}
      </View>

      <Modal
        transparent
        animationType="fade"
        visible={noteModalVisible}
        onRequestClose={() => setNoteModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            onPress={() => setNoteModalVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.noteModal}>
            <Text style={styles.noteModalTitle}>Remarque publique</Text>
            <Text style={styles.noteModalDescription}>Elle sera visible sur votre profil pendant 24 heures.</Text>
            <TextInput
              accessibilityLabel="Remarque publique"
              value={noteDraft}
              onChangeText={setNoteDraft}
              maxLength={60}
              placeholder="Écrivez une courte remarque…"
              placeholderTextColor={theme.muted}
              style={styles.noteInput}
              autoFocus
            />
            <Text style={styles.noteCounter}>{noteDraft.length} / 60</Text>
            {noteError ? <Text style={styles.profileError}>{noteError}</Text> : null}
            <View style={styles.noteActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setNoteModalVisible(false)}
                style={styles.noteCancel}
              >
                <Text style={styles.noteActionText}>Annuler</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: noteSaving }}
                disabled={noteSaving}
                onPress={() => void saveNote()}
                style={[styles.noteSave, noteSaving && styles.noteSaveDisabled]}
              >
                <Text style={styles.noteActionText}>{noteSaving ? "Publication…" : "Partager"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={creatorVisible}
        onRequestClose={() => setCreatorVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.highlightCreator}>
            <View style={styles.creatorHeader}>
              <Text style={styles.noteModalTitle}>Nouveau contenu à la une</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fermer"
                onPress={() => setCreatorVisible(false)}
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>
            {creatorStep === 1 ? (
              <View style={styles.creatorStep}>
                <Text style={styles.creatorLabel}>Nom de contenu à la une</Text>
                <TextInput
                  accessibilityLabel="Nom de contenu à la une"
                  value={highlightTitle}
                  onChangeText={setHighlightTitle}
                  maxLength={30}
                  placeholder="Ex. pp, Colliers, Avis…"
                  placeholderTextColor={theme.muted}
                  style={styles.noteInput}
                  autoFocus
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={!highlightTitle.trim()}
                  onPress={() => setCreatorStep(2)}
                  style={[styles.creatorPrimaryButton, !highlightTitle.trim() && styles.disabledButton]}
                >
                  <Text style={styles.creatorPrimaryText}>Suivant</Text>
                </Pressable>
              </View>
            ) : creatorStep === 2 ? (
              <View style={styles.creatorStep}>
                <Text style={styles.creatorDescription}>Ajoutez une ou plusieurs photos ou vidéos.</Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={highlightBusy}
                  onPress={() => void addPhotosToCreator()}
                  style={styles.creatorSecondaryButton}
                >
                  <Ionicons name="images-outline" size={17} color={theme.text} />
                  <Text style={styles.creatorSecondaryText}>
                    {highlightBusy ? "Importation…" : "Choisir des médias"}
                  </Text>
                </Pressable>
                <ScrollView style={styles.mediaPickerGrid} contentContainerStyle={styles.mediaPickerGridContent}>
                  {highlightPhotos.map((item) => (
                    <View key={item.id} style={styles.mediaPickerTile}>
                      <HighlightThumbnail item={item} mode="tile" />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Retirer ce média"
                        onPress={() => {
                          const remaining = highlightPhotos.filter((photo) => photo.id !== item.id);
                          setHighlightPhotos(remaining);
                          if (highlightCoverId === item.id) setHighlightCoverId(remaining[0]?.id ?? "");
                        }}
                        style={styles.removeMediaButton}
                      >
                        <Ionicons name="close" size={14} color={theme.white} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
                <View style={styles.creatorActions}>
                  <CreatorButton label="Retour" secondary onPress={() => setCreatorStep(1)} />
                  <CreatorButton
                    label="Suivant"
                    disabled={!highlightPhotos.length || highlightBusy}
                    onPress={() => {
                      setHighlightCoverId((current) => current || highlightPhotos[0]?.id || "");
                      setCreatorStep(3);
                    }}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.creatorStep}>
                <Text style={styles.creatorDescription}>Choisissez la couverture du cercle.</Text>
                <ScrollView style={styles.mediaPickerGrid} contentContainerStyle={styles.mediaPickerGridContent}>
                  {highlightPhotos.map((item) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: highlightCoverId === item.id }}
                      onPress={() => setHighlightCoverId(item.id)}
                      style={[styles.mediaPickerTile, highlightCoverId === item.id && styles.selectedCoverTile]}
                    >
                      <HighlightThumbnail item={item} mode="tile" />
                      {highlightCoverId === item.id ? (
                        <View style={styles.coverCheck}><Ionicons name="checkmark" size={15} color={theme.white} /></View>
                      ) : null}
                    </Pressable>
                  ))}
                </ScrollView>
                <View style={styles.creatorActions}>
                  <CreatorButton label="Retour" secondary onPress={() => setCreatorStep(2)} />
                  <CreatorButton
                    label="Publier"
                    disabled={!highlightCoverId || highlightBusy}
                    onPress={() => void createHighlight()}
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(activeHighlight && activeHighlightItem)}
        animationType="fade"
        onRequestClose={() => setViewerHighlightId(null)}
        statusBarTranslucent
      >
        {activeHighlight && activeHighlightItem ? (
          <View style={styles.viewer}>
            {activeHighlightItem.type === "video" ? (
              <HighlightVideo
                key={activeHighlightItem.id}
                uri={activeHighlightItem.url}
                paused={viewerPaused || viewerMenuVisible || Boolean(editHighlightId)}
                muted={viewerMuted}
                onComplete={advanceHighlight}
              onProgress={updateViewerProgress}
              />
            ) : (
              <Image source={{ uri: activeHighlightItem.url }} style={styles.viewerImage} resizeMode="contain" />
            )}
            <View style={styles.viewerTop}>
              <View style={styles.progressRow}>
                {activeHighlight.items.map((item, index) => {
                  const amount = index < viewerItemIndex
                    ? 1
                    : index === viewerItemIndex
                      ? Math.min(1, viewerProgress / 5000)
                      : 0;
                  return (
                    <View key={item.id} style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${amount * 100}%` }]} />
                    </View>
                  );
                })}
              </View>
              <View style={styles.viewerHeader}>
                <Avatar uri={profile.photoUri} size={36} />
                <View style={styles.viewerIdentity}>
                  <Text style={styles.viewerTitle}>{activeHighlight.title}</Text>
                  <Text style={styles.viewerAge}>{formatHighlightAge(activeHighlightItem.createdAt)}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={viewerPaused ? "Reprendre" : "Mettre en pause"}
                  onPress={() => setViewerPaused((paused) => !paused)}
                  style={styles.viewerIconButton}
                >
                  <Ionicons name={viewerPaused ? "play" : "pause"} size={20} color={theme.white} />
                </Pressable>
                {activeHighlightItem.type === "video" ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={viewerMuted ? "Activer le son" : "Couper le son"}
                    onPress={() => setViewerMuted((muted) => !muted)}
                    style={styles.viewerIconButton}
                  >
                    <Ionicons name={viewerMuted ? "volume-mute" : "volume-high"} size={20} color={theme.white} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Options du contenu à la une"
                  onPress={() => setViewerMenuVisible((visible) => !visible)}
                  style={styles.viewerIconButton}
                >
                  <Ionicons name="ellipsis-horizontal" size={21} color={theme.white} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fermer le lecteur"
                  onPress={() => {
                    setViewerHighlightId(null);
                    setViewerMenuVisible(false);
                  }}
                  style={styles.viewerIconButton}
                >
                  <Ionicons name="close" size={22} color={theme.white} />
                </Pressable>
              </View>
              {viewerMenuVisible ? (
                <View style={styles.highlightMenu}>
                  <HighlightMenuItem label="Modifier" onPress={() => startEditingHighlight(activeHighlight)} />
                  <HighlightMenuItem label="Ajouter des médias" onPress={() => void addPhotosToHighlight()} />
                  <HighlightMenuItem label="À propos de ce compte" onPress={() => showHighlightMenuAction("about")} />
                  <HighlightMenuItem label="Voir les statistiques" onPress={() => showHighlightMenuAction("stats")} />
                  <HighlightMenuItem label="Booster la story" onPress={() => showHighlightMenuAction("boost")} />
                  <View style={styles.menuDivider} />
                  <HighlightMenuItem
                    label="Supprimer ce média"
                    danger
                    onPress={() => {
                      setViewerMenuVisible(false);
                      confirmAction("Supprimer ce média ?", "Cette action est définitive.", () => void deleteCurrentHighlightItem());
                    }}
                  />
                  <HighlightMenuItem
                    label="Supprimer le contenu à la une"
                    danger
                    onPress={() => {
                      setViewerMenuVisible(false);
                      confirmAction("Supprimer ce contenu à la une ?", "Tous les médias de ce cercle seront supprimés.", () => void deleteHighlight());
                    }}
                  />
                </View>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Média précédent"
              onPress={() => {
                if (viewerItemIndex > 0) setViewerItemIndex((index) => index - 1);
                setViewerProgress(0);
              }}
              style={styles.viewerPrevious}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Média suivant"
              onPress={() => {
                if (viewerItemIndex + 1 < activeHighlight.items.length) {
                  setViewerItemIndex((index) => index + 1);
                  setViewerProgress(0);
                } else {
                  setViewerHighlightId(null);
                }
              }}
              style={styles.viewerNext}
            />
            <View pointerEvents="none" style={styles.viewerFooter}>
              <Text style={styles.viewerCounter}>{viewerItemIndex + 1} / {activeHighlight.items.length}</Text>
            </View>
          </View>
        ) : null}
      </Modal>

      <Modal
        transparent
        animationType="fade"
        visible={Boolean(editHighlightId)}
        onRequestClose={() => setEditHighlightId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.highlightCreator}>
            <View style={styles.creatorHeader}>
              <Text style={styles.noteModalTitle}>Modifier le contenu</Text>
              <Pressable accessibilityRole="button" onPress={() => setEditHighlightId(null)}>
                <Ionicons name="close" size={22} color={theme.muted} />
              </Pressable>
            </View>
            <TextInput
              accessibilityLabel="Nom du contenu à la une"
              value={editHighlightTitle}
              onChangeText={setEditHighlightTitle}
              maxLength={30}
              placeholder="Nom"
              placeholderTextColor={theme.muted}
              style={styles.noteInput}
            />
            <Text style={styles.creatorDescription}>Choisissez une nouvelle couverture.</Text>
            <ScrollView style={styles.mediaPickerGrid} contentContainerStyle={styles.mediaPickerGridContent}>
              {activeHighlight?.items.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: editHighlightCoverId === item.id }}
                  onPress={() => setEditHighlightCoverId(item.id)}
                  style={[styles.mediaPickerTile, editHighlightCoverId === item.id && styles.selectedCoverTile]}
                >
                  <HighlightThumbnail item={item} mode="tile" />
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.creatorActions}>
              <CreatorButton label="Annuler" secondary onPress={() => setEditHighlightId(null)} />
              <CreatorButton label="Enregistrer" disabled={!editHighlightTitle.trim()} onPress={() => void saveHighlightEdit()} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function CreatorButton({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.creatorButton,
        secondary && styles.creatorButtonSecondary,
        disabled && styles.disabledButton,
      ]}
    >
      <Text style={[styles.creatorPrimaryText, secondary && styles.creatorSecondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

function HighlightThumbnail({ item, mode }: { item: HighlightItem; mode: "cover" | "tile" }) {
  const mediaStyle = mode === "cover" ? styles.highlightCover : styles.mediaPickerImage;
  if (item.type === "video") {
    return (
      <View style={[mediaStyle, styles.videoThumbnail]}>
        <Ionicons name="play-circle" size={mode === "cover" ? 27 : 34} color={theme.white} />
      </View>
    );
  }
  return <Image source={{ uri: item.url }} style={mediaStyle} resizeMode="cover" />;
}

function HighlightVideo({
  uri,
  paused,
  muted,
  onComplete,
  onProgress,
}: {
  uri: string;
  paused: boolean;
  muted: boolean;
  onComplete: () => void;
  onProgress: (progress: number) => void;
}) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.timeUpdateEventInterval = 0.1;
  });

  useEffect(() => {
    player.muted = muted;
    if (paused) player.pause();
    else player.play();
  }, [muted, paused, player]);

  useEffect(() => {
    const completeSubscription = player.addListener("playToEnd", onComplete);
    const progressSubscription = player.addListener("timeUpdate", ({ currentTime }) => {
      if (player.duration > 0) onProgress(Math.min(1, currentTime / player.duration));
    });
    return () => {
      completeSubscription.remove();
      progressSubscription.remove();
    };
  }, [onComplete, onProgress, player]);

  return (
    <VideoView
      player={player}
      style={styles.viewerVideo}
      contentFit="contain"
      nativeControls={false}
      playsInline
      allowsVideoFrameAnalysis={false}
    />
  );
}

function HighlightMenuItem({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.highlightMenuItem, pressed && styles.highlightMenuItemPressed]}
    >
      <Text style={[styles.highlightMenuLabel, danger && styles.highlightMenuDanger]}>{label}</Text>
    </Pressable>
  );
}

function formatHighlightAge(createdAt: string) {
  const ageInWeeks = Math.floor((Date.now() - new Date(createdAt).getTime()) / (7 * 24 * 60 * 60 * 1000));
  if (ageInWeeks >= 1) return `il y a ${ageInWeeks} sem`;
  const ageInDays = Math.floor((Date.now() - new Date(createdAt).getTime()) / (24 * 60 * 60 * 1000));
  if (ageInDays >= 1) return `il y a ${ageInDays} j`;
  return "À l’instant";
}

function Stat({ value, label, onPress }: { value: string; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: { gap: 22 },
  profileHeader: { flexDirection: "row", alignItems: "flex-start", gap: 20 },
  avatarColumn: { alignItems: "center", paddingTop: 34 },
  noteBubble: { position: "absolute", top: 0, zIndex: 1, minWidth: 62, maxWidth: 128, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.surfaceRaised },
  noteText: { color: theme.muted, fontSize: 10 },
  profileDetails: { flex: 1, minWidth: 0, gap: 8 },
  handleRow: { minHeight: 30, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  name: { color: theme.text, fontSize: 15, fontWeight: "500" },
  handle: { flexShrink: 1, color: theme.text, fontSize: 17, fontWeight: "700" },
  bio: { color: theme.text, fontSize: 12, lineHeight: 17 },
  profileLink: { flexDirection: "row", alignItems: "center", gap: 5 },
  profileLinkText: { flexShrink: 1, color: theme.text, fontSize: 11, fontWeight: "600" },
  profileActions: { flexDirection: "row" },
  profileAction: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: theme.surfaceRaised },
  profileActionText: { color: theme.text, fontSize: 11, fontWeight: "700" },
  highlightsRow: { alignItems: "flex-start", gap: 16, paddingRight: 12 },
  highlight: { width: 72, alignItems: "center", gap: 7, marginTop: 4, marginBottom: 8 },
  highlightCircle: { width: 68, height: 68, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 2, borderColor: theme.border, borderRadius: 34, backgroundColor: theme.surface },
  highlightCover: { width: "100%", height: "100%" },
  videoThumbnail: { alignItems: "center", justifyContent: "center", backgroundColor: "#252a32" },
  highlightLabel: { color: theme.text, fontSize: 10, fontWeight: "600" },
  highlightNotice: { color: "#f0a3ab", fontSize: 10, lineHeight: 15 },
  profileTabs: { flexDirection: "row", justifyContent: "space-around", borderBottomWidth: 1, borderBottomColor: theme.border },
  profileTab: { flex: 1, height: 46, alignItems: "center", justifyContent: "center" },
  profileTabActive: { borderBottomWidth: 2, borderBottomColor: theme.text },
  postGrid: { flexDirection: "row", flexWrap: "wrap", gap: 2 },
  gridTile: { position: "relative", width: "32.9%", aspectRatio: 1, backgroundColor: theme.surfaceRaised },
  gridImage: { width: "100%", height: "100%" },
  gridPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", padding: 10 },
  gridPlaceholderText: { color: theme.text, fontSize: 10, textAlign: "center" },
  tileIcon: { position: "absolute", top: 7, right: 7 },
  removeFavorite: { position: "absolute", top: 6, right: 6, padding: 4, borderRadius: 12, backgroundColor: "#0008" },
  emptyGrid: { minHeight: 190, alignItems: "center", justifyContent: "center", gap: 10, padding: 20 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 3 },
  stat: { flexDirection: "row", alignItems: "center", gap: 3 },
  statValue: { color: theme.text, fontSize: 11, fontWeight: "700" },
  statLabel: { color: theme.text, fontSize: 10 },
  emptyTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  profileError: { color: "#ff8992", fontSize: 10 },
  modalBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: "#000a" },
  noteModal: { width: "100%", maxWidth: 420, gap: 12, padding: 20, borderWidth: 1, borderColor: theme.border, borderRadius: 16, backgroundColor: theme.surface },
  noteModalTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  noteModalDescription: { color: theme.muted, fontSize: 12 },
  noteInput: { minHeight: 46, borderWidth: 1, borderColor: theme.border, borderRadius: 9, paddingHorizontal: 12, color: theme.text, backgroundColor: theme.background },
  noteCounter: { alignSelf: "flex-end", color: theme.muted, fontSize: 10 },
  noteActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  noteCancel: { minHeight: 38, justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 9, paddingHorizontal: 14 },
  noteSave: { minHeight: 38, justifyContent: "center", borderRadius: 9, paddingHorizontal: 16, backgroundColor: "#2563eb" },
  noteSaveDisabled: { opacity: 0.6 },
  noteActionText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  highlightCreator: { width: "100%", maxWidth: 460, maxHeight: "90%", gap: 16, padding: 18, borderWidth: 1, borderColor: theme.border, borderRadius: 16, backgroundColor: "#111419" },
  creatorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  creatorStep: { gap: 14 },
  creatorLabel: { color: "#d1d5db", fontSize: 12, fontWeight: "600" },
  creatorDescription: { color: theme.muted, fontSize: 12 },
  creatorPrimaryButton: { minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#7c3aed" },
  creatorButton: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#7c3aed", paddingHorizontal: 12 },
  creatorButtonSecondary: { borderWidth: 1, borderColor: theme.border, backgroundColor: "#191e24" },
  creatorPrimaryText: { color: theme.white, fontSize: 12, fontWeight: "700" },
  creatorSecondaryButtonText: { color: theme.text },
  creatorSecondaryButton: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: "#191e24" },
  creatorSecondaryText: { color: theme.text, fontSize: 12, fontWeight: "600" },
  creatorActions: { flexDirection: "row", gap: 9 },
  disabledButton: { opacity: 0.4 },
  mediaPickerGrid: { maxHeight: 260 },
  mediaPickerGridContent: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mediaPickerTile: { position: "relative", width: "31.5%", aspectRatio: 1, overflow: "hidden", borderWidth: 2, borderColor: "transparent", borderRadius: 10, backgroundColor: theme.surfaceRaised },
  mediaPickerImage: { width: "100%", height: "100%" },
  selectedCoverTile: { borderColor: "#a78bfa" },
  coverCheck: { position: "absolute", right: 5, top: 5, width: 22, height: 22, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: "#7c3aed" },
  removeMediaButton: { position: "absolute", right: 4, top: 4, width: 22, height: 22, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: "#000b" },
  viewer: { flex: 1, justifyContent: "center", backgroundColor: "#000" },
  viewerImage: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" },
  viewerVideo: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" },
  viewerTop: { position: "absolute", zIndex: 3, top: 0, left: 0, right: 0, paddingTop: 42, paddingHorizontal: 12 },
  progressRow: { flexDirection: "row", gap: 4, marginBottom: 12 },
  progressTrack: { height: 2, flex: 1, overflow: "hidden", borderRadius: 2, backgroundColor: "#ffffff66" },
  progressFill: { height: "100%", backgroundColor: theme.white },
  viewerHeader: { flexDirection: "row", alignItems: "center", gap: 9 },
  viewerIdentity: { flex: 1, gap: 2 },
  viewerTitle: { color: theme.white, fontSize: 12, fontWeight: "700" },
  viewerAge: { color: "#dedede", fontSize: 10 },
  viewerIconButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  highlightMenu: { position: "absolute", zIndex: 5, top: 82, right: 8, width: 240, overflow: "hidden", borderWidth: 1, borderColor: "#353b43", borderRadius: 12, backgroundColor: "#15191fee", paddingVertical: 5 },
  highlightMenuItem: { minHeight: 38, justifyContent: "center", paddingHorizontal: 13 },
  highlightMenuItemPressed: { backgroundColor: "#ffffff12" },
  highlightMenuLabel: { color: theme.text, fontSize: 11, fontWeight: "500" },
  highlightMenuDanger: { color: "#ff8992" },
  menuDivider: { height: 1, marginVertical: 4, backgroundColor: theme.border },
  viewerPrevious: { position: "absolute", zIndex: 1, top: 100, bottom: 40, left: 0, width: "32%" },
  viewerNext: { position: "absolute", zIndex: 1, top: 100, right: 0, bottom: 40, width: "32%" },
  viewerFooter: { position: "absolute", bottom: 28, left: 0, right: 0, alignItems: "center" },
  viewerCounter: { color: "#ffffffb8", fontSize: 10 },
});
