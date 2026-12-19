import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  FilterChips,
  ModerationSheet,
  Page,
  PageHeading,
  PlayerRow,
  SearchInput,
  SectionHeading,
} from "../../components/NexusUI";
import { RANKS, ROLES, useNexus } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

const HERO_TRENDS = [
  { name: "Kagura", role: "Mid Lane", signal: "+18 %", note: "Contrôle · rotations" },
  { name: "Fredrinn", role: "Jungle", signal: "+12 %", note: "Objectifs · frontline" },
  { name: "Tigreal", role: "Roam", signal: "+9 %", note: "Vision · engagement" },
];

function normalize(value: string) {
  return value.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export default function ExploreScreen() {
  const router = useRouter();
  const { players, followedPlayers, blockedPlayers, toggleFollow, blockPlayer, reportPlayer } = useNexus();
  const [query, setQuery] = useState("");
  const [rank, setRank] = useState("Tous");
  const [role, setRole] = useState("Tous");
  const [moderationTarget, setModerationTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const matches = useMemo(
    () => players.filter((player) => {
      if (blockedPlayers.has(player.id)) return false;
      const textMatches = !query || normalize(
        `${player.username} ${player.rank} ${player.role} ${player.status}`,
      ).includes(normalize(query));
      return textMatches && (rank === "Tous" || player.rank === rank) && (role === "Tous" || player.role === role);
    }),
    [players, blockedPlayers, query, rank, role],
  );

  return (
    <>
      <Page reserveRightRail>
        <PageHeading
          eyebrow="DÉCOUVRIR LA COMMUNAUTÉ"
          title="Explorer."
          subtitle="Joueurs, héros, stratégies et tendances pour préparer votre prochaine partie."
        />
        <SearchInput value={query} onChangeText={setQuery} placeholder="Chercher joueur, rang ou rôle..." />
        <View style={styles.section}>
          <SectionHeading eyebrow="TROUVEZ VOTRE DUO" title={`${matches.length} joueurs à découvrir`} />
          <Text style={styles.filterLabel}>Rang</Text>
          <FilterChips options={["Tous", ...RANKS]} selected={rank} onSelect={setRank} />
          <Text style={styles.filterLabel}>Rôle</Text>
          <FilterChips options={["Tous", ...ROLES]} selected={role} onSelect={setRole} />
          <View style={styles.playerList}>
            {matches.map((player) => (
              <PlayerRow
                key={player.id}
                player={player}
                followed={followedPlayers.has(player.id)}
                onFollow={() => toggleFollow(player.id)}
                onInvite={() => setNotice(`Invitation envoyée à ${player.username}.`)}
                onModerate={() => setModerationTarget(player.id)}
              />
            ))}
            {matches.length === 0 ? <Text style={styles.empty}>Aucun joueur avec ces critères.</Text> : null}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading eyebrow="MÉTA COMMUNAUTAIRE" title="Héros tendance" />
          {HERO_TRENDS.map((hero) => (
            <View key={hero.name} style={styles.heroRow}>
              <View style={styles.heroEmblem}><Text style={styles.heroInitial}>{hero.name[0]}</Text></View>
              <View style={styles.heroInfo}>
                <Text style={styles.heroName}>{hero.name}</Text>
                <Text style={styles.heroMeta}>{hero.role} · {hero.note}</Text>
              </View>
              <Text style={styles.trend}>{hero.signal}</Text>
            </View>
          ))}
        </View>

        <View style={styles.challengeCard}>
          <Text style={styles.eyebrow}>DÉFI COMMUNAUTAIRE · CETTE SEMAINE</Text>
          <Text style={styles.challengeTitle}>Le cinq idéal</Text>
          <Text style={styles.challengeText}>
            Réunissez cinq rôles différents, partagez un build et grimpez dans le classement NEXUS.
          </Text>
          <ActionButton label="Trouver des coéquipiers" onPress={() => router.push("/community")} />
        </View>
        <Text style={styles.disclaimer}>
          Les noms des héros sont utilisés uniquement pour organiser les discussions des joueurs. NEXUS est indépendant et non officiel.
        </Text>
      </Page>
      <ModerationSheet
        username={moderationTarget}
        visible={moderationTarget !== null}
        onClose={() => setModerationTarget(null)}
        onBlock={(username) => {
          blockPlayer(username);
          setModerationTarget(null);
          setNotice(`${username} est bloqué dans cette session.`);
        }}
        onReport={(username, reason) => {
          reportPlayer(username, reason);
          setModerationTarget(null);
          setNotice(`Signalement de ${username} enregistré pour cette session.`);
        }}
      />
      {notice ? (
        <Pressable style={styles.toast} onPress={() => setNotice("")}>
          <Text style={styles.toastText}>{notice}  ×</Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 11 },
  filterLabel: { color: theme.muted, fontSize: 9, fontWeight: "700" },
  playerList: { borderTopWidth: 1, borderTopColor: theme.border },
  empty: { color: theme.muted, fontSize: 10, paddingVertical: 18 },
  heroRow: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 11, borderBottomWidth: 1, borderBottomColor: theme.border },
  heroEmblem: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#50585a", borderRadius: 10, backgroundColor: theme.surfaceRaised },
  heroInitial: { color: theme.text, fontSize: 17, fontWeight: "700" },
  heroInfo: { flex: 1, gap: 5 },
  heroName: { color: theme.text, fontSize: 11, fontWeight: "700" },
  heroMeta: { color: theme.muted, fontSize: 9 },
  trend: { color: "#d8dbd9", fontSize: 10, fontWeight: "700" },
  challengeCard: { gap: 10, borderWidth: 1, borderColor: "#454c4e", borderRadius: 11, backgroundColor: theme.surface, padding: 16 },
  eyebrow: { color: theme.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1.4 },
  challengeTitle: { color: theme.text, fontSize: 15, fontWeight: "700" },
  challengeText: { color: theme.muted, fontSize: 10, lineHeight: 16 },
  disclaimer: { color: theme.muted, fontSize: 8, lineHeight: 13 },
  toast: { position: "absolute", bottom: 15, right: 15, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.surfaceRaised, padding: 12 },
  toastText: { color: theme.text, fontSize: 10 },
});
