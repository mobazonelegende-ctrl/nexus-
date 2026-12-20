import { useEffect, useState } from "react";
import {
  Image,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import { VideoView, useVideoPlayer } from "expo-video";
import type { Player, Post, PostComment, Story } from "../context/NexusContext";
import { theme } from "../constants/theme";
import { FEED_MAX_WIDTH } from "../constants/layout";

export function Page({
  children,
  maxWidth = FEED_MAX_WIDTH,
}: {
  children: ReactNode;
  maxWidth?: number;
}) {
  const { width } = useWindowDimensions();
  const spacing = Math.min(28, Math.max(14, width * 0.045));
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.pageContent}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.page,
          { maxWidth },
          {
            padding: spacing,
            alignSelf: "center",
          },
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}

export function PageHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.pageHeading}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.pageTitle}>{title}</Text>
      <Text style={styles.pageSubtitle}>{subtitle}</Text>
    </View>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function Avatar({
  uri,
  size = 42,
}: {
  uri: string;
  size?: number;
}) {
  return (
    <Image
      source={{ uri }}
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityIgnoresInvertColors
    />
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{children}</Text>
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  secondary = false,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        secondary && styles.secondaryButton,
        compact && styles.compactButton,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function SearchInput({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search-outline" size={18} color={theme.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

function VideoMedia({ uri, maxHeight }: { uri: string; maxHeight?: number }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      style={[styles.postMedia, maxHeight ? { maxHeight } : null]}
      contentFit="cover"
      nativeControls
      playsInline
      allowsVideoFrameAnalysis={false}
    />
  );
}

function ImageMedia({ uri, maxHeight }: { uri: string; maxHeight?: number }) {
  const { width } = useWindowDimensions();
  const aspectRatio = width < 600 ? 0.95 : 1;
  return (
    <Image
      source={{ uri }}
      style={[styles.postMedia, { aspectRatio }, maxHeight ? { maxHeight } : null]}
      resizeMode="cover"
    />
  );
}

export function PostCard({
  post,
  liked,
  saved,
  reposted,
  followed,
  isOwnPost,
  comments,
  onLike,
  onFollow,
  onComment,
  onRepost,
  onShare,
  onSave,
  onReport,
  onAboutAccount,
  onAboutPost,
  onOpen,
  onOpenProfile,
  onCopyLink,
  onDelete,
  onArchive,
  mediaMaxHeight,
}: {
  post: Post;
  liked: boolean;
  saved: boolean;
  reposted: boolean;
  followed: boolean;
  isOwnPost: boolean;
  comments: PostComment[];
  onLike: () => void;
  onFollow: () => void;
  onComment: (text: string) => void;
  onRepost: () => void;
  onShare: () => void;
  onSave: () => void;
  onReport: () => void;
  onAboutAccount: () => void;
  onAboutPost: () => void;
  onOpen: () => void;
  onOpenProfile?: () => void;
  onCopyLink: () => void;
  onDelete: () => void;
  onArchive?: () => void;
  mediaMaxHeight?: number;
}) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  function runMenuAction(action: () => void) {
    setMenuVisible(false);
    action();
  }

  function requestDelete() {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("Supprimer cette publication ? Cette action est définitive.")) {
        onDelete();
      }
      return;
    }

    setDeleteVisible(true);
  }

  function requestArchive() {
    if (!onArchive) return;
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("Archiver cette publication ?")) onArchive();
      return;
    }
    Alert.alert("Archiver cette publication ?", "Elle sera masquée de votre fil.", [
      { text: "Annuler", style: "cancel" },
      { text: "Archiver", onPress: onArchive },
    ]);
  }

  return (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <Pressable
          accessibilityRole={onOpenProfile ? "button" : undefined}
          accessibilityLabel={onOpenProfile ? `Voir le profil de ${post.author.username}` : undefined}
          onPress={onOpenProfile}
          disabled={!onOpenProfile}
        >
          <Avatar uri={post.author.avatar} size={42} />
        </Pressable>
        <View style={styles.postAuthor}>
          {post.repostedBy ? (
            <Text style={styles.repostLabel}>
              ↻ {post.repostedBy === "Vous" ? "Vous avez republié" : `@${post.repostedBy} a republié`}
            </Text>
          ) : post.repostOfPostId ? (
            <Text style={styles.repostLabel}>↻ Vous avez republié</Text>
          ) : null}
          <Pressable
            accessibilityRole={onOpenProfile ? "button" : undefined}
            accessibilityLabel={onOpenProfile ? `Voir le profil de ${post.author.username}` : undefined}
            onPress={onOpenProfile}
            disabled={!onOpenProfile}
            style={styles.postIdentity}
          >
            <Text style={styles.authorName}>{post.author.username}</Text>
            <View style={styles.nexusMark}><Text style={styles.nexusMarkText}>N</Text></View>
            <Text style={styles.mutedSmall}>· {post.createdAt}</Text>
          </Pressable>
          <Text style={styles.mutedSmall}>
            {post.rank} · {post.role}
          </Text>
        </View>
        {!isOwnPost ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={followed ? `Ne plus suivre ${post.author.username}` : `Suivre ${post.author.username}`}
            accessibilityState={{ selected: followed }}
            onPress={onFollow}
            style={[styles.followButton, followed && styles.followingButton]}
          >
            <Text style={[styles.followText, followed && styles.followingText]}>
              {followed ? "Suivi" : "Suivre"}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.menuAnchor}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Options de la publication de ${post.author.username}`}
            onPress={() => setMenuVisible((visible) => !visible)}
            style={styles.menuBubble}
            hitSlop={8}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={theme.text} />
          </Pressable>
          {menuVisible ? (
            <View style={styles.postMenu}>
              <MenuItem label="Signaler" onPress={() => runMenuAction(onReport)} />
              <MenuItem label="À propos de ce compte" onPress={() => runMenuAction(onAboutAccount)} />
              <MenuItem label="À propos de cette publication" onPress={() => runMenuAction(onAboutPost)} />
              <MenuItem label="Accéder à la publication" onPress={() => runMenuAction(onOpen)} />
              <MenuItem label="Partager sur…" onPress={() => runMenuAction(onShare)} />
              <MenuItem label="Copier le lien" onPress={() => runMenuAction(onCopyLink)} />
              {isOwnPost && !post.repostOfPostId && onArchive ? (
                <MenuItem label="Archiver la publication" onPress={() => runMenuAction(requestArchive)} />
              ) : null}
              {isOwnPost && !post.repostOfPostId ? (
                <MenuItem
                  label="Supprimer la publication"
                  danger
                  onPress={() => runMenuAction(requestDelete)}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      {post.location ? (
        <View style={styles.postLocation}>
          <Ionicons name="location-outline" size={13} color={theme.muted} />
          <Text style={styles.postLocationText}>{post.location}</Text>
        </View>
      ) : null}

      {post.mediaUnavailable ? (
        <View style={styles.mediaUnavailable} accessibilityRole="alert">
          <Ionicons name="warning-outline" size={25} color={theme.muted} />
          <Text style={styles.mediaUnavailableText}>Fichier vidéo local expiré. Re-téléversez la vidéo pour la restaurer.</Text>
        </View>
      ) : post.mediaUri && post.mediaKind === "video" ? (
        <VideoMedia uri={post.mediaUri} maxHeight={mediaMaxHeight} />
      ) : post.mediaUri ? (
        <ImageMedia uri={post.mediaUri} maxHeight={mediaMaxHeight} />
      ) : (
        <View style={styles.textMedia}>
          <Text style={styles.textMediaMark}>N</Text>
          <Text style={styles.textMediaLabel}>STRATÉGIE DE JOUEUR</Text>
        </View>
      )}

      {post.kind === "Build" ? (
        <View style={styles.buildPanel}>
          <Text style={styles.buildTitle}>{post.hero || "Guide de jeu"}</Text>
          <Text style={styles.buildDescription}>
            {post.buildItems || "Stratégie partagée par le joueur"}
          </Text>
        </View>
      ) : null}

      <View style={styles.postActions}>
        <View style={styles.socialActions}>
          <SocialAction label="J’aime" icon={liked ? "heart" : "heart-outline"} count={post.likes} active={liked} onPress={onLike} />
          <SocialAction label="Commenter" icon="chatbubble-outline" count={comments.length} onPress={() => setCommentsVisible(true)} />
          <SocialAction label="Reposter" icon="repeat-outline" count={post.reposts} active={reposted} onPress={onRepost} />
          <SocialAction label="Partager" icon="paper-plane-outline" onPress={onShare} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? "Retirer des favoris" : "Enregistrer dans les favoris"}
          accessibilityState={{ selected: saved }}
          onPress={onSave}
          hitSlop={8}
          style={styles.saveButton}
        >
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={20} color={saved ? "#b99aff" : theme.text} />
        </Pressable>
      </View>
      {post.kind !== "Build" ? (
        <Text style={styles.postKind}>{post.kind.toLocaleUpperCase("fr")}</Text>
      ) : null}
      <Text style={styles.caption}>
        <Text style={styles.authorName}>{post.author.username} </Text>
        {post.caption}
      </Text>
      {post.emoji ? <Text style={styles.postEmoji}>{post.emoji}</Text> : null}
      {post.collaborators?.length ? (
        <Text style={styles.postCollaborators}>
          Avec {post.collaborators.map((username) => `@${username}`).join(", ")}
        </Text>
      ) : null}
      {post.hero ? <Text style={styles.postTags}>#{post.role.replace(" ", "")} #teamplay</Text> : null}
      <CommentsSheet
        visible={commentsVisible}
        comments={comments}
        allowComments={post.commentsEnabled !== false}
        onClose={() => setCommentsVisible(false)}
        onSubmit={onComment}
      />
      {Platform.OS !== "web" ? (
        <Modal
          transparent
          animationType="fade"
          visible={deleteVisible}
          onRequestClose={() => setDeleteVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Supprimer cette publication ?</Text>
              <Text style={styles.modalDescription}>Cette action est définitive.</Text>
              <View style={styles.deleteActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDeleteVisible(false)}
                  style={styles.cancelDelete}
                >
                  <Text style={styles.cancelDeleteText}>Annuler</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDeleteVisible(false);
                    onDelete();
                  }}
                  style={styles.confirmDelete}
                >
                  <Text style={styles.confirmDeleteText}>Supprimer</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

function MenuItem({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.menuItem}>
      <Text style={[styles.menuItemText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

function SocialAction({
  label,
  icon,
  count,
  active = false,
  onPress,
}: {
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  count?: number;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.socialAction}>
      <Ionicons name={icon} size={20} color={active ? "#f16d80" : theme.text} />
      {count !== undefined ? <Text style={styles.socialCount}>{count}</Text> : null}
    </Pressable>
  );
}

export function CommentsSheet({
  visible,
  comments,
  allowComments,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  comments: PostComment[];
  allowComments: boolean;
  onClose: () => void;
  onSubmit: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");

  function submit() {
    const text = draft.trim();
    if (!text) return;
    onSubmit(text);
    setDraft("");
  }

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.commentsCard}>
          <View style={styles.commentsHeader}>
            <Text style={styles.modalTitle}>Commentaires</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose}>
              <Text style={styles.closeIcon}>×</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.commentsList} contentContainerStyle={styles.commentsContent}>
            {comments.length ? comments.map((comment) => (
              <View key={comment.id} style={styles.commentRow}>
                <Text style={styles.commentAuthor}>{comment.author}</Text>
                <Text style={styles.commentText}>{comment.text}</Text>
              </View>
            )) : <Text style={styles.modalDescription}>Aucun commentaire pour le moment.</Text>}
          </ScrollView>
          {allowComments ? (
            <View style={styles.commentComposer}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Écrire un commentaire..."
                placeholderTextColor={theme.muted}
                style={styles.commentInput}
                maxLength={500}
                onSubmitEditing={submit}
                returnKeyType="send"
              />
              <Pressable accessibilityRole="button" onPress={submit} style={styles.commentSend}>
                <Text style={styles.commentSendText}>Envoyer</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.commentsDisabled}>
              Les commentaires sont fermés pour cette publication.
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function StoryViewer({
  story,
  stories,
  onClose,
  onViewed,
}: {
  story: Story | null;
  stories: Story[];
  onClose: () => void;
  onViewed: (storyId: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const group = story ? stories.filter((item) => item.authorId === story.authorId) : [];
  useEffect(() => {
    setIndex(story ? Math.max(0, group.findIndex((item) => item.id === story.id)) : 0);
  }, [story?.id]);
  const current = group[index] ?? story;

  if (!story || !current) return null;

  function advance() {
    onViewed(current.id);
    if (index + 1 < group.length) setIndex(index + 1);
    else onClose();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.storyOverlay}>
        <Image source={{ uri: current.mediaUri }} style={styles.storyImage} resizeMode="contain" />
        <View style={styles.storyTop}>
          <View style={styles.storyProgress}>
            {group.map((item, itemIndex) => (
              <View key={item.id} style={[styles.storyProgressSegment, itemIndex <= index && styles.storyProgressDone]} />
            ))}
          </View>
          <View style={styles.storyAuthor}>
            <Avatar uri={current.authorAvatar} size={32} />
            <Text style={styles.storyAuthorName}>{current.authorName}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer la story">
              <Text style={styles.storyClose}>×</Text>
            </Pressable>
          </View>
        </View>
        <Pressable style={styles.storyTapArea} onPress={advance} accessibilityRole="button" accessibilityLabel="Story suivante" />
      </View>
    </Modal>
  );
}

export function PlayerRow({
  player,
  followed,
  inviteSent = false,
  onFollow,
  onInvite,
  onModerate,
}: {
  player: Player;
  followed: boolean;
  inviteSent?: boolean;
  onFollow: () => void;
  onInvite?: () => void;
  onModerate?: () => void;
}) {
  return (
    <View style={styles.playerRow}>
      <View style={styles.playerAvatarWrap}>
        <Avatar uri={player.avatar} size={44} />
        {player.online ? <View style={styles.onlineIndicator} /> : null}
      </View>
      <View style={styles.playerInfo}>
        <View style={styles.playerTitleRow}>
          <Text numberOfLines={1} style={styles.playerHandle}>@{player.username}</Text>
          <View style={styles.playerRankBadge}>
            <Text style={styles.playerRankText}>{player.rank}</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={styles.playerMeta}>
          {player.role} · {player.winRate} % V
        </Text>
        <Text numberOfLines={1} style={[styles.playerStatus, player.online && styles.playerStatusOnline]}>
          {player.status}
        </Text>
      </View>
      <View style={styles.playerActions}>
        {onInvite ? inviteSent
          ? <Text style={styles.invitationSent}>Invitation envoyée</Text>
          : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Inviter ${player.username}`}
              onPress={onInvite}
              style={styles.invitePlayerButton}
            >
              <Text style={styles.invitePlayerText}>Inviter</Text>
            </Pressable>
          )
          : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={followed ? `Ne plus suivre ${player.username}` : `Suivre ${player.username}`}
          accessibilityState={{ selected: followed }}
          onPress={onFollow}
          style={[styles.followPlayerButton, followed && styles.followedPlayerButton]}
        >
          <Text style={styles.followPlayerText}>{followed ? "Suivi" : "Suivre"}</Text>
        </Pressable>
        {onModerate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Options de sécurité pour ${player.username}`}
            onPress={onModerate}
            hitSlop={8}
            style={styles.playerOptionsButton}
          >
            <Ionicons name="ellipsis-horizontal" size={17} color={theme.muted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function FilterChips({
  options,
  selected,
  onSelect,
  compact = false,
}: {
  options: readonly string[];
  selected: string;
  onSelect: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <ScrollView
      style={compact && styles.compactChipScroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.chipRow, compact && styles.compactChipRow]}
    >
      {options.map((option) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: selected === option }}
          key={option}
          onPress={() => onSelect(option)}
          style={[styles.chip, compact && styles.compactChip, selected === option && styles.selectedChip]}
        >
          <Text style={[styles.chipText, compact && styles.compactChipText, selected === option && styles.selectedChipText]}>
            {option}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function ModerationSheet({
  username,
  visible,
  onClose,
  onBlock,
  onReport,
}: {
  username: string | null;
  visible: boolean;
  onClose: () => void;
  onBlock: (username: string) => void;
  onReport: (username: string, reason: string) => void;
}) {
  const [reason, setReason] = useState("Harcèlement ou intimidation");
  if (!username) return null;

  const reasons = [
    "Harcèlement ou intimidation",
    "Contenu inapproprié",
    "Triche ou comportement abusif",
    "Spam ou publicité",
  ];

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.eyebrow}>SÉCURITÉ DE LA COMMUNAUTÉ</Text>
          <Text style={styles.modalTitle}>Compte · {username}</Text>
          <Text style={styles.modalDescription}>
            Les signalements sont confidentiels. Le blocage masque ce joueur de votre espace.
          </Text>
          <Text style={styles.fieldLabel}>Motif du signalement</Text>
          <View style={styles.reasonList}>
            {reasons.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ checked: reason === item }}
                onPress={() => setReason(item)}
                style={[styles.reasonOption, reason === item && styles.selectedReason]}
              >
                <Text style={styles.reasonText}>{item}</Text>
                <Text style={styles.reasonMark}>{reason === item ? "●" : "○"}</Text>
              </Pressable>
            ))}
          </View>
          <ActionButton label="Envoyer le signalement" onPress={() => onReport(username, reason)} />
          <ActionButton
            label="Bloquer ce compte"
            secondary
            onPress={() => onBlock(username)}
          />
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancelButton}>
            <Text style={styles.cancelText}>Annuler</Text>
          </Pressable>
          <Text style={styles.modalFootnote}>
            Version démo : les signalements ne sont pas transmis à une équipe de modération.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.background },
  pageContent: { flexGrow: 1, paddingBottom: 36 },
  page: { width: "100%", maxWidth: FEED_MAX_WIDTH, alignSelf: "center", gap: 20 },
  pageHeading: { gap: 8, marginBottom: 4 },
  eyebrow: { color: theme.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.6 },
  pageTitle: { color: theme.text, fontSize: 28, fontWeight: "800", letterSpacing: -1 },
  pageSubtitle: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  sectionTitle: { color: theme.text, fontSize: 15, fontWeight: "700" },
  avatar: { backgroundColor: theme.surfaceRaised },
  badge: { borderWidth: 1, borderColor: theme.border, borderRadius: 30, paddingHorizontal: 9, paddingVertical: 5 },
  badgeText: { color: "#d0d2d2", fontSize: 9, fontWeight: "600" },
  actionButton: { minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: theme.text, paddingHorizontal: 13 },
  actionText: { color: "#111517", fontSize: 10, fontWeight: "700" },
  secondaryButton: { borderWidth: 1, borderColor: "#4b5255", backgroundColor: "transparent" },
  secondaryText: { color: theme.text },
  compactButton: { minHeight: 32, paddingHorizontal: 10 },
  pressed: { opacity: 0.72 },
  search: { height: 44, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.surface, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: theme.text, fontSize: 12 },
  postCard: { overflow: "hidden", borderWidth: 1, borderColor: theme.border, borderRadius: 11, backgroundColor: theme.background, marginBottom: 20 },
  postHeader: { position: "relative", zIndex: 5, elevation: 5, minHeight: 61, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 },
  postLocation: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 13 },
  postLocationText: { color: theme.muted, fontSize: 9 },
  postAuthor: { flex: 1, gap: 4 },
  postIdentity: { flexDirection: "row", alignItems: "center", gap: 5 },
  nexusMark: { width: 13, height: 13, alignItems: "center", justifyContent: "center", borderRadius: 4, backgroundColor: "#9b7aff" },
  nexusMarkText: { color: "#100d19", fontSize: 8, fontWeight: "900" },
  followButton: { minHeight: 30, justifyContent: "center", borderRadius: 8, backgroundColor: "#9b7aff", paddingHorizontal: 12 },
  followText: { color: "#100d19", fontSize: 9, fontWeight: "800" },
  followingButton: { borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface },
  followingText: { color: theme.text },
  authorName: { color: theme.text, fontSize: 11, fontWeight: "700" },
  mutedSmall: { color: theme.muted, fontSize: 9 },
  moreButton: { color: theme.text, fontSize: 23, fontWeight: "700", letterSpacing: 2, paddingHorizontal: 4 },
  repostLabel: { color: theme.muted, fontSize: 8, fontWeight: "600" },
  menuAnchor: { position: "relative", zIndex: 5, alignItems: "flex-end" },
  menuBubble: { width: 30, height: 30, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 16, backgroundColor: theme.surface },
  postMenu: { position: "absolute", top: 36, right: 0, zIndex: 10, width: 230, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: "#171c1f", paddingVertical: 4, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
  menuItem: { minHeight: 35, justifyContent: "center", paddingHorizontal: 12 },
  menuItemText: { color: theme.text, fontSize: 9, fontWeight: "500" },
  dangerText: { color: "#ff808b" },
  deleteActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 4 },
  cancelDelete: { minHeight: 36, justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 7, paddingHorizontal: 12 },
  cancelDeleteText: { color: theme.text, fontSize: 10, fontWeight: "600" },
  confirmDelete: { minHeight: 36, justifyContent: "center", borderRadius: 7, backgroundColor: "#bf3e4c", paddingHorizontal: 12 },
  confirmDeleteText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  postMedia: { width: "100%", aspectRatio: 1, backgroundColor: theme.surfaceRaised },
  mediaUnavailable: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: theme.surfaceRaised, padding: 20 },
  mediaUnavailableText: { maxWidth: 280, color: theme.muted, fontSize: 10, lineHeight: 15, textAlign: "center" },
  textMedia: { minHeight: 180, alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceRaised },
  textMediaMark: { color: theme.text, fontSize: 70, fontWeight: "800", letterSpacing: -8 },
  textMediaLabel: { color: theme.muted, fontSize: 9, fontWeight: "700", letterSpacing: 2 },
  buildPanel: { gap: 5, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 5 },
  buildTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  buildDescription: { color: theme.muted, fontSize: 10, lineHeight: 16 },
  postActions: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  socialActions: { flex: 1, flexDirection: "row", alignItems: "center", gap: 17 },
  socialAction: { minWidth: 27, minHeight: 38, flexDirection: "row", alignItems: "center", gap: 4 },
  socialCount: { color: "#c5c7c7", fontSize: 8 },
  saveButton: { minWidth: 28, height: 38, alignItems: "center", justifyContent: "center" },
  saveIcon: { color: theme.text, fontSize: 17 },
  savedIcon: { color: "#fff" },
  recommendButton: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 6 },
  recommendIcon: { color: theme.text, fontSize: 19, fontWeight: "700" },
  selectedIcon: { color: "#fff" },
  actionLabel: { color: "#c5c7c7", fontSize: 10, fontWeight: "600" },
  postKind: { color: theme.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  caption: { color: "#d7d9d9", fontSize: 11, lineHeight: 17, paddingHorizontal: 13, paddingBottom: 7 },
  postEmoji: { color: theme.text, fontSize: 16, paddingHorizontal: 13 },
  postCollaborators: { color: theme.muted, fontSize: 9, paddingHorizontal: 13, paddingBottom: 8 },
  postTags: { color: theme.muted, fontSize: 9, paddingHorizontal: 13, paddingBottom: 14 },
  playerRow: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.surface, paddingHorizontal: 12, paddingVertical: 10 },
  playerAvatarWrap: { position: "relative", flexShrink: 0 },
  playerInfo: { flex: 1, minWidth: 0, gap: 4 },
  playerTitleRow: { minWidth: 0, flexDirection: "row", alignItems: "center", gap: 7 },
  playerHandle: { flexShrink: 1, color: theme.text, fontSize: 11, fontWeight: "700" },
  playerRankBadge: { flexShrink: 0, borderRadius: 5, backgroundColor: "#ffffff12", paddingHorizontal: 6, paddingVertical: 3 },
  playerRankText: { color: "#d1d4d4", fontSize: 8, fontWeight: "600" },
  playerMeta: { color: theme.muted, fontSize: 9 },
  playerStatus: { color: "#9da3a5", fontSize: 9 },
  playerStatusOnline: { color: "#6bd5a0" },
  playerActions: { flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  invitePlayerButton: { minHeight: 32, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: "#b99aff", paddingHorizontal: 10 },
  invitePlayerText: { color: "#171221", fontSize: 9, fontWeight: "700" },
  followPlayerButton: { minHeight: 32, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#ffffff24", borderRadius: 8, backgroundColor: "#ffffff05", paddingHorizontal: 9 },
  followedPlayerButton: { borderColor: theme.border, backgroundColor: theme.surfaceRaised },
  followPlayerText: { color: theme.text, fontSize: 9, fontWeight: "600" },
  playerOptionsButton: { width: 26, height: 32, alignItems: "center", justifyContent: "center" },
  invitationSent: { maxWidth: 72, color: "#c5a8ff", fontSize: 8, fontWeight: "600", textAlign: "center" },
  onlineIndicator: { position: "absolute", right: 0, bottom: 1, width: 11, height: 11, borderWidth: 2, borderColor: theme.surface, borderRadius: 6, backgroundColor: "#34d399" },
  chipRow: { flexDirection: "row", gap: 7, paddingVertical: 2 },
  compactChipScroll: { flex: 1, minWidth: 0 },
  compactChipRow: { gap: 5 },
  chip: { borderWidth: 1, borderColor: theme.border, borderRadius: 20, backgroundColor: theme.surface, paddingHorizontal: 11, paddingVertical: 8 },
  compactChip: { paddingHorizontal: 9, paddingVertical: 5 },
  compactChipText: { fontSize: 8 },
  selectedChip: { borderColor: "#c7caca", backgroundColor: "#252b2d" },
  chipText: { color: "#aeb2b3", fontSize: 9, fontWeight: "600" },
  selectedChipText: { color: theme.text },
  modalOverlay: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: "#000b" },
  modalCard: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: "#151a1d", padding: 20 },
  commentsCard: { width: "100%", maxWidth: 520, height: "72%", alignSelf: "center", gap: 13, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: "#151a1d", padding: 18 },
  commentsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  closeIcon: { color: theme.text, fontSize: 24, paddingHorizontal: 5 },
  commentsList: { flex: 1 },
  commentsContent: { gap: 14, paddingVertical: 8 },
  commentRow: { gap: 4 },
  commentAuthor: { color: theme.text, fontSize: 10, fontWeight: "700" },
  commentText: { color: "#d7d9d9", fontSize: 10, lineHeight: 15 },
  commentComposer: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10 },
  commentsDisabled: { borderTopWidth: 1, borderTopColor: theme.border, color: theme.muted, fontSize: 10, paddingTop: 12 },
  commentInput: { flex: 1, minHeight: 40, borderWidth: 1, borderColor: theme.border, borderRadius: 7, color: theme.text, paddingHorizontal: 10, fontSize: 10 },
  commentSend: { minHeight: 38, justifyContent: "center", paddingHorizontal: 10 },
  commentSendText: { color: theme.text, fontSize: 10, fontWeight: "700" },
  storyOverlay: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#050708" },
  storyImage: { position: "absolute", width: "100%", height: "100%" },
  storyTop: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 2, paddingHorizontal: 14, paddingTop: 12 },
  storyProgress: { flexDirection: "row", gap: 4, marginBottom: 10 },
  storyProgressSegment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: "#ffffff66" },
  storyProgressDone: { backgroundColor: "#fff" },
  storyAuthor: { flexDirection: "row", alignItems: "center", gap: 8 },
  storyAuthorName: { flex: 1, color: "#fff", fontSize: 11, fontWeight: "700" },
  storyClose: { color: "#fff", fontSize: 27, paddingHorizontal: 8 },
  storyTapArea: { position: "absolute", top: 65, bottom: 0, left: 0, right: 0, zIndex: 1 },
  modalTitle: { color: theme.text, fontSize: 20, fontWeight: "700" },
  modalDescription: { color: theme.muted, fontSize: 11, lineHeight: 17 },
  fieldLabel: { color: "#d2d4d4", fontSize: 10, fontWeight: "600" },
  reasonList: { gap: 6 },
  reasonOption: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 7, padding: 10 },
  selectedReason: { borderColor: "#878e90", backgroundColor: theme.surfaceRaised },
  reasonText: { color: "#e1e2e2", fontSize: 10 },
  reasonMark: { color: theme.text, fontSize: 13 },
  cancelButton: { alignItems: "center", padding: 7 },
  cancelText: { color: theme.muted, fontSize: 10, fontWeight: "600" },
  modalFootnote: { color: theme.muted, fontSize: 8, lineHeight: 12, textAlign: "center" },
  notice: { borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.surface, padding: 11 },
  noticeText: { color: "#c5c8c8", fontSize: 10, lineHeight: 15 },
});
