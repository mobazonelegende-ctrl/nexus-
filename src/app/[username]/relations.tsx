import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import AccountSettings from "../../components/AccountSettings";
import { Avatar, Page } from "../../components/NexusUI";
import { useNexus } from "../../context/NexusContext";
import { apiRequest } from "../../lib/api";
import { theme } from "../../constants/theme";

type RelationTab = "followers" | "following";

type Relation = {
  id: string;
  username: string;
  rank: string;
  role: string;
  avatar_url: string | null;
  status: string;
};

type ProfileCounts = {
  followers_count: number;
  following_count: number;
};

export default function RelationsScreen() {
  const { username, tab } = useLocalSearchParams<{ username: string; tab?: string }>();
  const router = useRouter();
  const {
    account,
    sessionToken,
    storageError,
    removeFollower,
    unfollowPlayer,
  } = useNexus();
  const activeTab: RelationTab = tab === "following" ? "following" : "followers";
  const [relations, setRelations] = useState<Relation[]>([]);
  const [counts, setCounts] = useState<ProfileCounts>({ followers_count: 0, following_count: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const isOwnProfile = account?.username.toLowerCase() === username?.toLowerCase();
  const sessionMissing = !sessionToken
    || error === "Connexion requise."
    || error === "Session expirée. Reconnectez-vous.";

  useEffect(() => {
    let active = true;
    setError("");

    apiRequest<{ profile: ProfileCounts }>(`/api/users/${encodeURIComponent(username)}`, sessionToken)
      .then(({ profile }) => {
        if (active) {
          setCounts({
            followers_count: profile.followers_count,
            following_count: profile.following_count,
          });
        }
      })
      .catch(() => {
        if (active && !sessionToken) setCounts({ followers_count: 0, following_count: 0 });
      });

    if (!sessionToken) {
      setRelations([]);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    apiRequest<{ relations: Relation[] }>(
      `/api/users/${encodeURIComponent(username)}/relations?tab=${activeTab}`,
      sessionToken,
    )
      .then(({ relations: result }) => {
        if (active) setRelations(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Impossible de charger cette liste.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, reloadKey, sessionToken, username]);

  async function removeRelation(relation: Relation) {
    setBusyId(relation.id);
    setError("");
    try {
      if (activeTab === "followers") {
        await removeFollower(relation.id);
        setCounts((current) => ({ ...current, followers_count: Math.max(0, current.followers_count - 1) }));
      } else {
        await unfollowPlayer(relation.id);
        setCounts((current) => ({ ...current, following_count: Math.max(0, current.following_count - 1) }));
      }
      setRelations((current) => current.filter((item) => item.id !== relation.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de supprimer cette relation.");
    } finally {
      setBusyId(null);
    }
  }

  function openLogin() {
    setLoginOpen(true);
  }

  return (
    <Page>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour au profil"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={19} color={theme.text} />
          </Pressable>
          <View style={styles.heading}>
            <Text numberOfLines={1} style={styles.handle}>@{username}</Text>
            <Text style={styles.title}>Relations</Text>
          </View>
        </View>

        <View style={styles.tabs}>
          <TabButton
            label="Abonnés"
            count={counts.followers_count}
            selected={activeTab === "followers"}
            onPress={() => router.setParams({ tab: "followers" })}
          />
          <TabButton
            label="Suivi(e)s"
            count={counts.following_count}
            selected={activeTab === "following"}
            onPress={() => router.setParams({ tab: "following" })}
          />
        </View>

        {sessionMissing ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="person-circle-outline" size={34} color={theme.text} />
            </View>
            <Text style={styles.emptyTitle}>Session non détectée</Text>
            <Text style={styles.emptyDescription}>
              Connectez-vous pour consulter et gérer vos abonnés et abonnements.
            </Text>
            {storageError ? <Text style={styles.sessionError}>{storageError}</Text> : null}
            <Pressable accessibilityRole="button" onPress={openLogin} style={styles.loginButton}>
              <Text style={styles.loginButtonText}>Se connecter</Text>
            </Pressable>
            <Text style={styles.previewHint}>
              Sur l’aperçu app.github.dev, rechargez la page puis reconnectez-vous si votre session a expiré.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyDescription}>Chargement des relations…</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="alert-circle-outline" size={32} color="#f0a3ab" />
            </View>
            <Text style={styles.emptyTitle}>La liste n’a pas pu être chargée</Text>
            <Text style={styles.emptyDescription}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setReloadKey((key) => key + 1)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Réessayer</Text>
            </Pressable>
          </View>
        ) : relations.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={32} color={theme.text} />
            </View>
            <Text style={styles.emptyTitle}>Aucun compte pour le moment</Text>
            <Text style={styles.emptyDescription}>
              {activeTab === "followers"
                ? "Les comptes qui vous suivent apparaîtront ici."
                : "Les comptes que vous suivez apparaîtront ici."}
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {relations.map((relation) => (
              <View key={relation.id} style={styles.row}>
                <Avatar
                  uri={relation.avatar_url ?? "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"}
                  size={44}
                />
                <View style={styles.identity}>
                  <Text style={styles.username}>@{relation.username}</Text>
                  <Text numberOfLines={1} style={styles.detail}>
                    {relation.status || `${relation.rank} · ${relation.role}`}
                  </Text>
                </View>
                {isOwnProfile ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: busyId === relation.id }}
                    disabled={busyId === relation.id}
                    onPress={() => void removeRelation(relation)}
                    style={({ pressed }) => [styles.removeButton, pressed && styles.removeButtonPressed]}
                  >
                    <Text style={styles.removeText}>{busyId === relation.id ? "…" : "Supprimer"}</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>
      {loginOpen ? (
        <AccountSettings initiallyOpen onDismiss={() => setLoginOpen(false)} />
      ) : null}
    </Page>
  );
}

function TabButton({
  label,
  count,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, selected && styles.activeTab, pressed && styles.tabPressed]}
    >
      <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>{label}</Text>
      <Text style={styles.tabCount}>({count})</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 2 },
  backButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#262b33", borderRadius: 18, backgroundColor: "#12151a" },
  heading: { flex: 1, gap: 2 },
  handle: { color: theme.muted, fontSize: 11 },
  title: { color: theme.text, fontSize: 19, fontWeight: "700" },
  tabs: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#222730" },
  tab: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderBottomWidth: 1, borderBottomColor: "transparent" },
  activeTab: { borderBottomColor: theme.text },
  tabPressed: { opacity: 0.75 },
  tabLabel: { color: theme.muted, fontSize: 12, fontWeight: "600" },
  tabLabelSelected: { color: theme.text },
  tabCount: { color: theme.muted, fontSize: 12, fontWeight: "500" },
  list: { gap: 8 },
  row: { minHeight: 66, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: "#1f242d", borderRadius: 12, backgroundColor: "#111419" },
  identity: { flex: 1, minWidth: 0, gap: 4 },
  username: { color: theme.text, fontSize: 13, fontWeight: "700" },
  detail: { color: theme.muted, fontSize: 11 },
  removeButton: { minHeight: 34, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: "#323844", borderRadius: 8 },
  removeButtonPressed: { borderColor: "#ef4444" },
  removeText: { color: "#e5e7eb", fontSize: 11, fontWeight: "600" },
  emptyCard: { alignItems: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 30, borderWidth: 1, borderColor: "#1f242d", borderRadius: 14, backgroundColor: "#111419" },
  emptyIcon: { width: 56, height: 56, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#2b3134", borderRadius: 28, backgroundColor: "#171c21" },
  emptyTitle: { color: theme.text, fontSize: 14, fontWeight: "600", textAlign: "center" },
  emptyDescription: { color: theme.muted, fontSize: 12, lineHeight: 17, textAlign: "center" },
  sessionError: { color: "#f0a3ab", fontSize: 10, textAlign: "center" },
  loginButton: { minHeight: 39, alignItems: "center", justifyContent: "center", marginTop: 4, paddingHorizontal: 20, borderRadius: 10, backgroundColor: "#2563eb" },
  loginButtonText: { color: theme.white, fontSize: 12, fontWeight: "700" },
  previewHint: { maxWidth: 390, marginTop: 3, color: "#7f878d", fontSize: 10, lineHeight: 15, textAlign: "center" },
  retryButton: { minHeight: 36, justifyContent: "center", marginTop: 4, paddingHorizontal: 14, borderWidth: 1, borderColor: "#323844", borderRadius: 8 },
  retryButtonText: { color: theme.text, fontSize: 11, fontWeight: "600" },
});
