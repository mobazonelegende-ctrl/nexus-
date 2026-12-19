import { useState } from "react";
import { Alert, Image, Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Avatar,
  FilterChips,
  Page,
} from "../../components/NexusUI";
import { RANKS, ROLES, useNexus, type Rank, type Role } from "../../context/NexusContext";
import { theme } from "../../constants/theme";
import { useRouter } from "expo-router";

const profileAvatar = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80";

const profileTabs = [
  { id: "posts", label: "Publications", icon: "grid-outline" },
  { id: "videos", label: "Vidéos", icon: "play-circle-outline" },
  { id: "favorites", label: "Favoris", icon: "bookmark-outline" },
  { id: "reposts", label: "Reposts", icon: "repeat-outline" },
  { id: "tagged", label: "Identifications", icon: "person-outline" },
] as const;

type ProfileTab = (typeof profileTabs)[number]["id"];

export default function ProfileScreen() {
  const { posts, followedPlayers, savedPosts, toggleSave, account, logout } = useNexus();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const username = account?.username ?? "alex.morgan";
  const myPosts = posts.filter((post) => post.author.username === username);
  const reposts = posts.filter((post) => post.repostedBy === username || (!account && post.repostedBy === "Vous"));
  const favoritePosts = posts.filter((post) => savedPosts.has(post.repostOfPostId ?? post.id));
  const recommendations = myPosts.reduce((total, post) => total + post.recommendations, 0);
  const visiblePosts = activeTab === "posts"
    ? myPosts
    : activeTab === "videos"
      ? myPosts.filter((post) => post.mediaKind === "video")
      : activeTab === "favorites"
        ? favoritePosts
        : activeTab === "reposts"
          ? reposts
          : [];
  const avatarSize = width >= 600 ? 150 : 88;

  return (
    <Page reserveRightRail>
      <View style={styles.profile}>
        <View style={styles.profileHeader}>
          <View style={[styles.avatarColumn, { width: avatarSize }]}>
            <View style={styles.noteBubble}><Text style={styles.noteText}>Note…</Text></View>
            <Avatar uri={profileAvatar} size={avatarSize} />
          </View>
          <View style={styles.profileDetails}>
            <View style={styles.handleRow}>
              <Text numberOfLines={1} style={styles.handle}>@{username}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Paramètres du compte"
                onPress={() => {
                  if (account) {
                    Alert.alert("Compte NEXUS", "Votre profil est synchronisé.", [
                      { text: "Fermer", style: "cancel" },
                      { text: "Se déconnecter", style: "destructive", onPress: () => { void logout(); } },
                    ]);
                  } else {
                    setAccountSheetOpen(true);
                  }
                }}
                hitSlop={10}
              >
                <Ionicons name="settings-outline" size={22} color={theme.text} />
              </Pressable>
            </View>
            <Text style={styles.name}>{account?.username ?? "Alex Morgan"}</Text>
            <View style={styles.stats}>
              <Stat value={String(myPosts.length)} label="publications" />
              <Stat value={String(followedPlayers.size)} label="joueurs suivis" />
              <Stat value={String(recommendations)} label="utiles reçus" />
            </View>
            <Text style={styles.bio}>
              Stratégie, jeu d’équipe et progression. À la recherche de coéquipiers motivés.
            </Text>
            <Text style={styles.profileMeta}>Mythique · Jungle</Text>
            <Text style={styles.profileMeta}>Disponible pour jouer · NEXUS</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push("/community")}
              style={styles.profileLink}
            >
              <Ionicons name="link-outline" size={14} color={theme.text} />
              <Text numberOfLines={1} style={styles.profileLinkText}>Trouver des joueurs sur NEXUS</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.profileActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => account
              ? Alert.alert("Modifier le profil", "La modification du profil sera bientôt disponible.")
              : setAccountSheetOpen(true)}
            style={styles.profileAction}
          >
            <Text style={styles.profileActionText}>Modifier le profil</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setArchiveOpen(true)}
            style={styles.profileAction}
          >
            <Text style={styles.profileActionText}>Voir l’archive</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajouter une story à la une"
          onPress={() => router.push("/")}
          style={styles.highlight}
        >
          <View style={styles.highlightCircle}>
            <Ionicons name="add" size={34} color={theme.muted} />
          </View>
          <Text style={styles.highlightLabel}>Nouveau</Text>
        </Pressable>

        <View style={styles.profileTabs}>
          {profileTabs.map((tab) => (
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
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retirer des favoris"
                    onPress={() => toggleSave(post.repostOfPostId ?? post.id)}
                    style={styles.removeFavorite}
                  >
                    <Ionicons name="bookmark" size={15} color={theme.white} />
                  </Pressable>
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.emptyGrid}>
            <Ionicons name={activeTab === "favorites" ? "bookmark-outline" : "images-outline"} size={30} color={theme.muted} />
            <Text style={styles.emptyTitle}>{activeTab === "posts" ? "Votre fil commence ici." : "Aucun contenu pour le moment."}</Text>
            <Text style={styles.emptyText}>
              {activeTab === "posts"
                ? "Partagez un moment ou un build pour le retrouver sur votre profil."
                : "Les contenus de cet onglet apparaîtront ici."}
            </Text>
          </View>
        )}
      </View>

      <AccountSheet visible={accountSheetOpen} onClose={() => setAccountSheetOpen(false)} />
      <Modal visible={archiveOpen} transparent animationType="fade" onRequestClose={() => setArchiveOpen(false)}>
        <View style={styles.accountOverlay}>
          <View style={styles.archiveCard}>
            <Text style={styles.accountTitle}>Votre archive</Text>
            <Text style={styles.emptyText}>Les publications archivées apparaîtront ici.</Text>
            <Pressable accessibilityRole="button" onPress={() => setArchiveOpen(false)} style={styles.submitButton}>
              <Text style={styles.submitButtonText}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function AccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { apiConfigured, login, register } = useNexus();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rank, setRank] = useState<Rank>("Mythique");
  const [role, setRole] = useState<Role>("Jungle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Configurez EXPO_PUBLIC_API_URL après avoir déployé le serveur Neon.");
      return;
    }
    if (!username.trim() || !password) {
      setNotice("Saisissez votre nom de joueur et votre mot de passe.");
      return;
    }
    if (mode === "register" && password.length < 12) {
      setNotice("Choisissez un mot de passe d’au moins 12 caractères.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") await login(username.trim(), password);
      else await register(username.trim(), password, rank, role);
      setPassword("");
      onClose();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.accountOverlay}>
        <View style={styles.accountSheet}>
          <View style={styles.accountHeading}>
            <Text style={styles.accountTitle}>Compte NEXUS</Text>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          {notice ? <Text style={styles.accountError}>{notice}</Text> : null}
          {!apiConfigured ? <Text style={styles.sheetHint}>Le serveur Neon sera accessible après configuration d’EXPO_PUBLIC_API_URL.</Text> : null}
          <View style={styles.modeSwitch}>
            <ModeButton selected={mode === "login"} label="Connexion" onPress={() => setMode("login")} />
            <ModeButton selected={mode === "register"} label="Créer un compte" onPress={() => setMode("register")} />
          </View>
          <Text style={styles.sheetLabel}>Nom de joueur</Text>
          <TextInput value={username} onChangeText={setUsername} placeholder="ex. alex.morgan" placeholderTextColor={theme.muted} autoCapitalize="none" autoCorrect={false} maxLength={30} style={styles.sheetInput} />
          <Text style={styles.sheetLabel}>Mot de passe {mode === "register" ? "(12 caractères minimum)" : ""}</Text>
          <TextInput value={password} onChangeText={setPassword} placeholder="Votre mot de passe" placeholderTextColor={theme.muted} secureTextEntry autoCapitalize="none" maxLength={72} style={styles.sheetInput} />
          {mode === "register" ? (
            <>
              <Text style={styles.sheetLabel}>Rang</Text>
              <FilterChips options={RANKS} selected={rank} onSelect={(value) => setRank(value as Rank)} />
              <Text style={styles.sheetLabel}>Rôle</Text>
              <FilterChips options={ROLES} selected={role} onSelect={(value) => setRole(value as Role)} />
            </>
          ) : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={[styles.submitButton, busy && styles.busyButton]}>
            <Text style={styles.submitButtonText}>{busy ? "Connexion…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</Text>
          </Pressable>
          <Text style={styles.sheetHint}>Le mot de passe est haché sur le serveur. La chaîne DATABASE_URL ne quitte jamais le backend.</Text>
        </View>
      </View>
    </Modal>
  );
}

function ModeButton({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.modeButton, selected && styles.modeButtonSelected]}>
      <Text style={[styles.modeText, selected && styles.modeTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { gap: 22 },
  profileHeader: { flexDirection: "row", alignItems: "flex-start", gap: 20 },
  avatarColumn: { alignItems: "center", paddingTop: 34 },
  noteBubble: { position: "absolute", top: 0, zIndex: 1, minWidth: 62, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.surfaceRaised },
  noteText: { color: theme.muted, fontSize: 10 },
  profileDetails: { flex: 1, minWidth: 0, gap: 8 },
  handleRow: { minHeight: 30, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  name: { color: theme.text, fontSize: 15, fontWeight: "500" },
  handle: { flexShrink: 1, color: theme.text, fontSize: 17, fontWeight: "700" },
  bio: { color: theme.text, fontSize: 12, lineHeight: 17 },
  profileMeta: { color: theme.muted, fontSize: 11, lineHeight: 15 },
  profileLink: { flexDirection: "row", alignItems: "center", gap: 5 },
  profileLinkText: { flexShrink: 1, color: theme.text, fontSize: 11, fontWeight: "600" },
  profileActions: { flexDirection: "row", gap: 8 },
  profileAction: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: theme.surfaceRaised },
  profileActionText: { color: theme.text, fontSize: 11, fontWeight: "700" },
  highlight: { alignItems: "center", alignSelf: "flex-start", gap: 7, marginTop: 4, marginBottom: 8 },
  highlightCircle: { width: 68, height: 68, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: theme.border, borderRadius: 34, backgroundColor: theme.surface },
  highlightLabel: { color: theme.text, fontSize: 10, fontWeight: "600" },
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
  accountOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "#000b" },
  accountSheet: { gap: 12, borderWidth: 1, borderColor: theme.border, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: "#151a1d", padding: 18, paddingBottom: 28 },
  archiveCard: { gap: 14, margin: 20, borderRadius: 14, backgroundColor: "#151a1d", padding: 20 },
  accountHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  accountTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
  closeText: { color: theme.text, fontSize: 25, paddingHorizontal: 5 },
  accountError: { color: "#ff9ba7", fontSize: 10, lineHeight: 15 },
  sheetHint: { color: theme.muted, fontSize: 8, lineHeight: 13 },
  modeSwitch: { flexDirection: "row", gap: 8 },
  modeButton: { flex: 1, minHeight: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 7 },
  modeButtonSelected: { backgroundColor: theme.surfaceRaised },
  modeText: { color: theme.muted, fontSize: 9, fontWeight: "600" },
  modeTextSelected: { color: theme.text },
  sheetLabel: { color: "#c5c8c8", fontSize: 9, fontWeight: "700" },
  sheetInput: { minHeight: 40, borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 10, fontSize: 10 },
  submitButton: { minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: theme.text },
  busyButton: { opacity: 0.6 },
  submitButtonText: { color: theme.background, fontSize: 10, fontWeight: "700" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 3 },
  stat: { flexDirection: "row", alignItems: "center", gap: 3 },
  statValue: { color: theme.text, fontSize: 11, fontWeight: "700" },
  statLabel: { color: theme.text, fontSize: 10 },
  emptyTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 9, lineHeight: 14 },
});
