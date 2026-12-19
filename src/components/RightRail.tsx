import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNexus } from "../context/NexusContext";
import { theme } from "../constants/theme";
import { getWeeklyLeaderboard } from "../lib/weeklyLeaderboard";
import { ActionButton, Avatar, SectionHeading } from "./NexusUI";

export function RightRail() {
  const router = useRouter();
  const { players, posts, blockedPlayers } = useNexus();
  const suggestions = players.filter((player) => !blockedPlayers.has(player.id)).slice(0, 3);
  const leaderboard = getWeeklyLeaderboard(players, posts, blockedPlayers);

  return (
    <View style={styles.rail}>
      <View style={styles.userCard}>
        <Avatar
          uri="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
          size={44}
        />
        <View style={styles.userDetails}>
          <Text style={styles.userName}>alex.morgan</Text>
          <Text style={styles.mutedText}>Mythique · Roam</Text>
        </View>
        <Pressable onPress={() => router.push("/profile")} accessibilityRole="button">
          <Text style={styles.linkText}>Profil</Text>
        </Pressable>
      </View>

      <View style={styles.leaderboardSection}>
        <View style={styles.leaderboardHeader}>
          <Text style={styles.leaderboardTitle}>Classement hebdo</Text>
          <Pressable onPress={() => router.push("/community")} accessibilityRole="button">
            <Text style={styles.linkText}>Tout voir</Text>
          </Pressable>
        </View>
        {leaderboard.map((player, index) => (
          <View key={player.id} style={styles.rankRow}>
            <Text style={styles.rankNumber}>0{index + 1}</Text>
            <Text style={styles.rankPlayerName} numberOfLines={1}>{player.username}</Text>
            <Text style={styles.score}>
              {player.weeklyScore !== undefined ? `${player.weeklyScore} pts` : `${player.winRate}%`}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.railSection}>
        <SectionHeading title="Coéquipiers suggérés" />
        {suggestions.map((player) => (
          <View key={player.id} style={styles.playerSuggestion}>
            <Avatar uri={player.avatar} size={34} />
            <View style={styles.userDetails}>
              <Text style={styles.userName}>{player.username}</Text>
              <Text style={styles.mutedText}>{player.rank} · {player.role}</Text>
            </View>
          </View>
        ))}
        <ActionButton label="Trouver une équipe" secondary onPress={() => router.push("/community")} />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  rail: { width: "100%", gap: 20, borderLeftWidth: 1, borderLeftColor: theme.border, paddingHorizontal: 18, paddingTop: 0, paddingBottom: 28 },
  userCard: { flexDirection: "row", alignItems: "center", gap: 10 },
  userDetails: { flex: 1, gap: 4 },
  userName: { color: theme.text, fontSize: 10, fontWeight: "700" },
  mutedText: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  linkText: { color: "#e5e6e5", fontSize: 9, fontWeight: "700" },
  railSection: { gap: 10 },
  leaderboardSection: { gap: 4 },
  leaderboardHeader: { minHeight: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 2 },
  leaderboardTitle: { color: theme.text, fontSize: 12, fontWeight: "700" },
  rankRow: { minHeight: 23, flexDirection: "row", alignItems: "center", gap: 7 },
  rankNumber: { width: 16, color: theme.muted, fontSize: 8 },
  rankPlayerName: { flex: 1, color: theme.text, fontSize: 9, fontWeight: "700" },
  score: { color: "#d0d2d2", fontSize: 8, fontWeight: "600" },
  playerSuggestion: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 4 },
});
