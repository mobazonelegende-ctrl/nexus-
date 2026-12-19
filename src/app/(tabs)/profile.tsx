import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  ActionButton,
  Avatar,
  Badge,
  FilterChips,
  Page,
  PageHeading,
  SectionHeading,
} from "../../components/NexusUI";
import { RANKS, ROLES, useNexus, type Rank, type Role } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const profileAvatar = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80";

export default function ProfileScreen() {
  const { posts, players, followedPlayers, savedPosts, blockedPlayers, toggleSave, unblockPlayer, account, logout } = useNexus();
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const myPosts = posts.filter((post) =>
    post.author.username === (account?.username ?? "alex.morgan") || post.repostedBy === account?.username,
  );
  const favoritePosts = posts.filter((post) => savedPosts.has(post.repostOfPostId ?? post.id));
  const myBlockedPlayers = players.filter((player) => blockedPlayers.has(player.id));
  const recommendations = myPosts.reduce((total, post) => total + post.recommendations, 0);

  return (
    <Page reserveRightRail>
      <PageHeading
        eyebrow="VOTRE ESPACE DE JEU"
        title="Profil."
        subtitle="Suivez votre activité et retrouvez vos publications communautaires."
      />

      <View style={styles.profileCard}>
        <View style={styles.identity}>
          <Avatar uri={profileAvatar} size={66} />
          <View style={styles.identityDetails}>
            <Text style={styles.name}>{account?.username ?? "Alex Morgan"}</Text>
            <Text style={styles.handle}>@{account?.username ?? "alex.morgan"}</Text>
            <View style={styles.badges}>
              <Badge>Mythique</Badge>
              <Badge>Jungle</Badge>
            </View>
          </View>
        </View>
        <Text style={styles.bio}>
          Stratégie, jeu d’équipe et progression. À la recherche de coéquipiers motivés.
        </Text>
        <Text style={styles.demoLabel}>{account ? "COMPTE NEXUS · SYNCHRONISÉ" : "PROFIL LOCAL · MODE DÉMONSTRATION"}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => account ? logout() : setAccountSheetOpen(true)}
        style={styles.accountButton}
      >
        <Text style={styles.accountButtonText}>{account ? "Se déconnecter" : "Créer un compte / Se connecter"}</Text>
      </Pressable>

      <View style={styles.stats}>
        <Stat value={String(myPosts.length)} label="Publications" />
        <Stat value={String(followedPlayers.size)} label="Joueurs suivis" />
        <Stat value={String(recommendations)} label="Utiles reçus" />
      </View>

      <View style={styles.section}>
        <SectionHeading eyebrow="VOTRE ACTIVITÉ" title="Publications" />
        {myPosts.length ? (
          myPosts.map((post) => (
            <View key={post.id} style={styles.postCard}>
              <View style={styles.postHeader}>
                <Text style={styles.postKind}>{post.kind.toLocaleUpperCase("fr")}</Text>
                <Text style={styles.postMeta}>{post.createdAt} · {post.rank} · {post.role}</Text>
              </View>
              {post.mediaUri ? (
                post.mediaKind === "image" ? (
                  <Image source={{ uri: post.mediaUri }} style={styles.postImage} resizeMode="cover" />
                ) : (
                  <View style={styles.videoPlaceholder}>
                    <Text style={styles.videoText}>Vidéo publiée · visible dans le fil</Text>
                  </View>
                )
              ) : null}
              {post.hero ? <Text style={styles.postTitle}>{post.hero}</Text> : null}
              {post.buildItems ? <Text style={styles.postMeta}>{post.buildItems}</Text> : null}
              <Text style={styles.caption}>{post.caption}</Text>
              <Text style={styles.postMeta}>△ {post.recommendations} recommandations</Text>
            </View>
          ))
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Votre fil commence ici.</Text>
            <Text style={styles.emptyText}>Partagez un moment ou un build pour le retrouver sur votre profil.</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeading eyebrow="VOTRE COLLECTION" title="Favoris" />
        {favoritePosts.length ? favoritePosts.map((post) => (
          <View key={post.id} style={styles.favoriteRow}>
            {post.mediaUri && post.mediaKind === "image" ? (
              <Image source={{ uri: post.mediaUri }} style={styles.favoriteImage} resizeMode="cover" />
            ) : (
              <View style={styles.favoritePlaceholder}><Text style={styles.favoritePlaceholderText}>N</Text></View>
            )}
            <View style={styles.favoriteDetails}>
              <Text style={styles.blockedName}>{post.author.username} · {post.kind}</Text>
              <Text numberOfLines={2} style={styles.postMeta}>{post.caption}</Text>
            </View>
            <ActionButton label="Retirer" compact secondary onPress={() => toggleSave(post.id)} />
          </View>
        )) : (
          <Text style={styles.emptyText}>Enregistrez une publication pour la retrouver ici.</Text>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeading eyebrow="CONTRÔLE DE VOTRE ESPACE" title="Comptes bloqués" />
        {myBlockedPlayers.length ? myBlockedPlayers.map((player) => (
          <View key={player.id} style={styles.blockedRow}>
            <View style={styles.blockedIdentity}>
              <Avatar uri={player.avatar} size={36} />
              <View>
                <Text style={styles.blockedName}>{player.username}</Text>
                <Text style={styles.postMeta}>{player.rank} · {player.role}</Text>
              </View>
            </View>
            <ActionButton label="Débloquer" compact secondary onPress={() => unblockPlayer(player.id)} />
          </View>
        )) : (
          <Text style={styles.emptyText}>Aucun compte bloqué. Vous pouvez gérer le blocage depuis les options d’un profil.</Text>
        )}
      </View>

      <View style={styles.disclaimer}>
        <Text style={styles.disclaimerText}>
          NEXUS est un projet communautaire indépendant, sans affiliation ni approbation de Moonton ou de Mobile Legends: Bang Bang.
        </Text>
      </View>
      <AccountSheet visible={accountSheetOpen} onClose={() => setAccountSheetOpen(false)} />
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
  profileCard: { gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 11, backgroundColor: theme.surface, padding: 16 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  identityDetails: { flex: 1, gap: 5 },
  name: { color: theme.text, fontSize: 15, fontWeight: "700" },
  handle: { color: theme.muted, fontSize: 10 },
  badges: { flexDirection: "row", gap: 7, marginTop: 2 },
  bio: { color: "#c5c8c8", fontSize: 10, lineHeight: 16 },
  demoLabel: { color: theme.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  accountButton: { minHeight: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 8 },
  accountButtonText: { color: theme.text, fontSize: 10, fontWeight: "600" },
  accountOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "#000b" },
  accountSheet: { gap: 12, borderWidth: 1, borderColor: theme.border, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: "#151a1d", padding: 18, paddingBottom: 28 },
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
  stats: { flexDirection: "row", borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface },
  stat: { flex: 1, minHeight: 67, alignItems: "center", justifyContent: "center", gap: 5 },
  statValue: { color: theme.text, fontSize: 14, fontWeight: "700" },
  statLabel: { color: theme.muted, fontSize: 8, textAlign: "center" },
  section: { gap: 12 },
  postCard: { gap: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 12 },
  postHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  postKind: { color: theme.text, fontSize: 8, fontWeight: "700", letterSpacing: 1 },
  postMeta: { color: theme.muted, fontSize: 8, lineHeight: 13 },
  postImage: { width: "100%", aspectRatio: 1.15, borderRadius: 7, backgroundColor: theme.surfaceRaised },
  videoPlaceholder: { minHeight: 120, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: theme.surfaceRaised },
  videoText: { color: theme.muted, fontSize: 9 },
  postTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  caption: { color: "#d7d9d9", fontSize: 10, lineHeight: 15 },
  favoriteRow: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 9, borderBottomWidth: 1, borderBottomColor: theme.border, paddingVertical: 8 },
  favoriteImage: { width: 52, height: 52, borderRadius: 6, backgroundColor: theme.surfaceRaised },
  favoritePlaceholder: { width: 52, height: 52, alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: theme.surfaceRaised },
  favoritePlaceholderText: { color: theme.text, fontSize: 22, fontWeight: "800" },
  favoriteDetails: { flex: 1, gap: 4 },
  empty: { gap: 7, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 15 },
  emptyTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  emptyText: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  blockedRow: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottomWidth: 1, borderBottomColor: theme.border },
  blockedIdentity: { flexDirection: "row", alignItems: "center", gap: 9 },
  blockedName: { color: theme.text, fontSize: 10, fontWeight: "700" },
  disclaimer: { borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 11 },
  disclaimerText: { color: theme.muted, fontSize: 8, lineHeight: 13 },
});
