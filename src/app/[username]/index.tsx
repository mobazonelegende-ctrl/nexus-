import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Avatar, Page } from "../../components/NexusUI";
import { useNexus, type Player, type Post } from "../../context/NexusContext";
import { usePersonalProfile } from "../../context/PersonalProfileContext";
import { apiRequest } from "../../lib/api";
import { theme } from "../../constants/theme";

type PublicProfile = {
  username: string;
  rank: string | null;
  role: string | null;
  avatar_url: string | null;
  post_count: number;
  followers_count: number;
  following_count: number;
  note_text: string | null;
};

export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const { sessionToken, apiConfigured, players, posts } = useNexus();
  const { profile: personalProfile } = usePersonalProfile();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const localProfile = createLocalProfile(username, players, posts, personalProfile);
    if (!apiConfigured) {
      setProfile(localProfile);
      setOffline(true);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    apiRequest<{ profile: PublicProfile }>(`/api/users/${encodeURIComponent(username)}`, sessionToken)
      .then(({ profile: result }) => {
        if (active) {
          setProfile(result);
          setOffline(false);
        }
      })
      .catch(() => {
        if (active) {
          setProfile(localProfile);
          setOffline(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [apiConfigured, personalProfile, players, posts, sessionToken, username]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <Page>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retour"
        onPress={goBack}
        style={styles.backButton}
      >
        <Ionicons name="arrow-back" size={20} color={theme.text} />
      </Pressable>
      {offline ? (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={14} color={theme.muted} />
          <Text style={styles.offlineText}>API Neon hors ligne · profil local affiché</Text>
        </View>
      ) : null}
      {profile ? (
        <View style={styles.profile}>
          <View style={styles.identity}>
            <View style={styles.avatarColumn}>
              {profile.note_text ? (
                <View style={styles.noteBubble}>
                  <Text numberOfLines={2} style={styles.noteText}>{profile.note_text}</Text>
                </View>
              ) : null}
              <Avatar
                uri={profile.avatar_url ?? "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80"}
                size={112}
              />
            </View>
            <View style={styles.details}>
              <Text style={styles.username}>@{profile.username}</Text>
              <Text style={styles.rank}>
                {profile.rank && profile.role ? `${profile.rank} · ${profile.role}` : "Profil local"}
              </Text>
            </View>
          </View>
          <View style={styles.stats}>
            <Stat
              value={profile.post_count}
              label="publications"
            />
            <Stat
              value={profile.followers_count}
              label="followers"
              onPress={() => router.push({
                pathname: "/[username]/relations",
                params: { username: profile.username, tab: "followers" },
              })}
            />
            <Stat
              value={profile.following_count}
              label="suivi(e)s"
              onPress={() => router.push({
                pathname: "/[username]/relations",
                params: { username: profile.username, tab: "following" },
              })}
            />
          </View>
          <Text style={styles.publicNoteHint}>
            {profile.note_text ? "Remarque publique · expire après 24 h" : "Aucune remarque publique"}
          </Text>
        </View>
      ) : loading ? <Text style={styles.loading}>Chargement du profil…</Text> : null}
    </Page>
  );
}

function createLocalProfile(
  username: string,
  players: Player[],
  posts: Post[],
  personalProfile: ReturnType<typeof usePersonalProfile>["profile"],
): PublicProfile {
  const normalizedUsername = username.toLowerCase();
  const player = players.find((item) => item.username.toLowerCase() === normalizedUsername)
    ?? posts.find((item) => item.author.username.toLowerCase() === normalizedUsername)?.author;
  const isPersonalProfile = personalProfile.username.toLowerCase() === normalizedUsername;
  return {
    username: player?.username ?? (isPersonalProfile ? personalProfile.username : username),
    rank: player?.rank ?? null,
    role: player?.role ?? null,
    avatar_url: player?.avatar ?? (isPersonalProfile ? personalProfile.photoUri : null),
    post_count: posts.filter((item) => item.author.username.toLowerCase() === normalizedUsername).length,
    followers_count: 0,
    following_count: 0,
    note_text: null,
  };
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const content = (
    <>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </>
  );
  if (!onPress) return <View style={styles.stat}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.stat}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 10, marginBottom: 22 },
  profile: { gap: 22 },
  offlineBanner: { flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.surface, paddingHorizontal: 10, paddingVertical: 8 },
  offlineText: { color: theme.muted, fontSize: 10 },
  identity: { flexDirection: "row", alignItems: "center", gap: 20 },
  avatarColumn: { position: "relative", alignItems: "center", paddingTop: 26 },
  noteBubble: { position: "absolute", top: 0, zIndex: 1, maxWidth: 132, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 14, backgroundColor: theme.surfaceRaised },
  noteText: { color: theme.text, fontSize: 10 },
  details: { flex: 1, gap: 8 },
  username: { color: theme.text, fontSize: 20, fontWeight: "700" },
  rank: { color: theme.muted, fontSize: 13 },
  stats: { flexDirection: "row", gap: 24 },
  stat: { flexDirection: "row", alignItems: "center", gap: 4 },
  statValue: { color: theme.text, fontSize: 13, fontWeight: "700" },
  statLabel: { color: theme.text, fontSize: 12 },
  publicNoteHint: { color: theme.muted, fontSize: 11 },
  loading: { color: theme.muted, fontSize: 12 },
});
