import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiRequest } from "../../lib/api";
import { getWeeklyLeaderboard } from "../../lib/weeklyLeaderboard";
import {
  ActionButton,
  FilterChips,
  ModerationSheet,
  Page,
  PageHeading,
  PlayerRow,
  SectionHeading,
} from "../../components/NexusUI";
import { PLAYERS, RANKS, ROLES, useNexus, type Player } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

export default function CommunityScreen() {
  const router = useRouter();
  const {
    players,
    posts,
    followedPlayers,
    sentTeamInviteIds,
    blockedPlayers,
    toggleFollow,
    sendTeamInvite,
    blockPlayer,
    reportPlayer,
    sessionToken,
    account,
  } = useNexus();
  const [rank, setRank] = useState("Tous");
  const [role, setRole] = useState("Tous");
  const [moderationTarget, setModerationTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<Player[] | null>(null);
  const [createTeamVisible, setCreateTeamVisible] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [teamBusy, setTeamBusy] = useState(false);

  useEffect(() => {
    if (!sessionToken) {
      setTeams([]);
      return;
    }
    let active = true;
    apiRequest<{ teams: TeamSummary[] }>("/api/teams", sessionToken)
      .then(({ teams: loadedTeams }) => {
        if (active) setTeams(loadedTeams);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Impossible de charger les équipes.");
      });
    return () => {
      active = false;
    };
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken) {
      setRemoteLeaderboard(null);
      return;
    }
    let active = true;
    apiRequest<{ players: Array<Omit<Player, "avatar"> & { avatar: string | null }> }>("/api/leaderboard", sessionToken)
      .then(({ players: rankedPlayers }) => {
        if (active) {
          setRemoteLeaderboard(rankedPlayers.map((player) => ({
            ...player,
            avatar: player.avatar ?? PLAYERS[0].avatar,
          })));
        }
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Impossible de charger le classement.");
      });
    return () => {
      active = false;
    };
  }, [sessionToken, posts.length]);

  const candidates = useMemo(
    () => players.filter((player) =>
      !blockedPlayers.has(player.id)
      && (rank === "Tous" || player.rank === rank)
      && (role === "Tous" || player.role === role),
    ),
    [players, blockedPlayers, rank, role],
  );
  const hasActiveFilters = rank !== "Tous" || role !== "Tous";
  const localLeaderboard = useMemo(() => {
    return getWeeklyLeaderboard(players, posts, blockedPlayers);
  }, [players, posts, blockedPlayers]);
  const leaderboard = remoteLeaderboard ?? localLeaderboard;

  async function createTeam() {
    if (!sessionToken) {
      setCreateTeamVisible(false);
      router.push({ pathname: "/login", params: { returnTo: "/community" } });
      return;
    }
    setTeamBusy(true);
    try {
      const { team } = await apiRequest<{ team: TeamSummary }>("/api/teams", sessionToken, {
        method: "POST",
        body: JSON.stringify({
          name: teamName.trim(),
          description: teamDescription.trim(),
          rank: rank === "Tous" ? null : rank,
          roleNeeded: role === "Tous" ? null : role,
        }),
      });
      setTeams((current) => [team, ...current]);
      setTeamName("");
      setTeamDescription("");
      setCreateTeamVisible(false);
      setNotice("Votre équipe a été créée.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de créer l’équipe.");
    } finally {
      setTeamBusy(false);
    }
  }

  async function toggleTeam(team: TeamSummary) {
    if (!sessionToken) {
      setNotice("Connectez-vous depuis votre profil pour rejoindre une équipe.");
      return;
    }
    try {
      if (team.joined) {
        await apiRequest(`/api/teams/${team.id}/join`, sessionToken, { method: "DELETE" });
        setTeams((current) => current.map((item) => item.id === team.id
          ? { ...item, joined: false, member_count: Math.max(0, item.member_count - 1) }
          : item));
        setNotice("Vous avez quitté l’équipe.");
      } else {
        await apiRequest(`/api/teams/${team.id}/join`, sessionToken, { method: "POST" });
        setTeams((current) => current.map((item) => item.id === team.id
          ? { ...item, joined: true, member_count: item.member_count + 1 }
          : item));
        setNotice("Vous avez rejoint l’équipe.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de modifier l’équipe.");
    }
  }

  async function invitePlayer(player: Player) {
    try {
      await sendTeamInvite(player.id);
      setNotice(`Invitation envoyée à ${player.username}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d’envoyer l’invitation.");
    }
  }

  return (
    <>
      <Page maxWidth={896}>
        <PageHeading
          eyebrow="ÉQUIPEZ-VOUS POUR LA VICTOIRE"
          title="Communauté."
          subtitle="Trouvez des coéquipiers qui jouent à votre rythme, votre rôle et votre rang."
        />
        <View style={styles.filterPanel}>
          <View style={styles.filterHeading}>
            <Text style={styles.filterTitle}>Filtrer les joueurs</Text>
            <View style={styles.filterHeadingActions}>
              <View style={styles.resultsBadge}>
                <Text style={styles.results}>{candidates.length} joueurs disponibles</Text>
              </View>
              {hasActiveFilters ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setRank("Tous");
                    setRole("Tous");
                  }}
                  style={styles.resetFilters}
                >
                  <Text style={styles.resetFiltersText}>Réinitialiser</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Rang</Text>
            <View style={styles.filterChoices}>
              <FilterChips compact options={["Tous", ...RANKS]} selected={rank} onSelect={setRank} />
            </View>
          </View>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Rôle recherché</Text>
            <View style={styles.filterChoices}>
              <FilterChips compact options={["Tous", ...ROLES]} selected={role} onSelect={setRole} />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading eyebrow="RECRUTEMENT" title="Joueurs disponibles" />
          <View style={styles.playerList}>
            {candidates.map((player) => (
              <PlayerRow
                key={player.id}
                player={player}
                followed={followedPlayers.has(player.id)}
                onFollow={() => toggleFollow(player.id)}
                inviteSent={sentTeamInviteIds.has(player.id)}
                onInvite={() => void invitePlayer(player)}
                onModerate={() => setModerationTarget(player.id)}
              />
            ))}
            {candidates.length === 0 ? <Text style={styles.empty}>Aucun joueur ne correspond à ces filtres.</Text> : null}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading
            eyebrow="CLASSEMENT COMMUNAUTAIRE"
            title="Classement hebdomadaire"
            action={<Text style={styles.accountHint}>+10 pts par publication</Text>}
          />
          <View style={styles.leaderboard}>
            {leaderboard.map((player, index) => (
              <View key={player.id} style={styles.leaderRow}>
                <Text style={styles.leaderRank}>0{index + 1}</Text>
                <View style={styles.leaderName}>
                  <Text style={styles.nameText}>{player.username}</Text>
                  <Text style={styles.rankText}>{player.rank} · {player.role}</Text>
                </View>
                <Text style={styles.leaderScore}>{player.weeklyScore !== undefined ? `${player.weeklyScore} pts` : `${player.winRate}%`}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading
            eyebrow="REJOIGNEZ UNE ÉQUIPE"
            title="Équipes"
            action={(
              <Pressable
                accessibilityRole="button"
                onPress={() => account
                  ? router.push("/settings")
                  : router.push({ pathname: "/login", params: { returnTo: "/community" } })}
              >
                <Text style={styles.accountHint}>{account ? `@${account.username}` : "Connexion requise · Se connecter"}</Text>
              </Pressable>
            )}
          />
          {teams.map((team) => (
            <View key={team.id} style={styles.teamCard}>
              <View style={styles.teamInfo}>
                <Text style={styles.teamName}>{team.name}</Text>
                <Text style={styles.teamMeta}>{team.member_count} membres · {team.rank ?? "Tous rangs"} · {team.role_needed ?? "Tous rôles"}</Text>
                <Text style={styles.teamDescription}>{team.description || `Équipe créée par @${team.owner_username}`}</Text>
              </View>
              {team.owner_username === account?.username ? (
                <Text style={styles.ownerBadge}>Créateur</Text>
              ) : (
                <ActionButton
                  label={team.joined ? "Quitter" : "Rejoindre"}
                  secondary={team.joined}
                  compact
                  onPress={() => toggleTeam(team)}
                />
              )}
            </View>
          ))}
          {sessionToken && teams.length === 0 ? <Text style={styles.empty}>Aucune équipe publiée. Créez la première.</Text> : null}
          <ActionButton
            label={sessionToken ? "Créer une équipe" : "Se connecter pour créer une équipe"}
            onPress={() => sessionToken
              ? setCreateTeamVisible(true)
              : router.push({ pathname: "/login", params: { returnTo: "/community" } })}
          />
        </View>

        <View style={styles.tournamentCard}>
          <View style={styles.tournamentCopy}>
            <Text style={styles.challengeTitle}>Organisez une compétition</Text>
            <Text style={styles.challengeBody}>Créez un tournoi communautaire et envoyez-le pour validation.</Text>
          </View>
          <ActionButton
            label="Créer une compétition"
            secondary
            onPress={() => router.push("/competitions/create")}
          />
        </View>

        <View style={styles.challenge}>
          <Text style={styles.eyebrow}>DÉFI COMMUNAUTAIRE · CETTE SEMAINE</Text>
          <Text style={styles.challengeTitle}>Le cinq idéal</Text>
          <Text style={styles.challengeBody}>
            Complétez les cinq rôles, partagez une stratégie d’équipe et gagnez des points communautaires.
          </Text>
          <ActionButton label="Relever le défi" secondary onPress={() => setNotice("Le défi communautaire est présenté ici; le suivi des résultats arrivera après la connexion des statistiques de jeu.")} />
        </View>
        <Text style={styles.safety}>
          Jouez dans le respect. Utilisez le menu d’un profil ou d’une publication pour le signaler ou le bloquer.
        </Text>
      </Page>
      <ModerationSheet
        username={moderationTarget}
        visible={moderationTarget !== null}
        onClose={() => setModerationTarget(null)}
        onBlock={(username) => {
          blockPlayer(username);
          setModerationTarget(null);
          setNotice(`${username} est bloqué et masqué dans cette session.`);
        }}
        onReport={(username, reason) => {
          reportPlayer(username, reason);
          setModerationTarget(null);
          setNotice(`Signalement de ${username} enregistré pour cette session.`);
        }}
      />
      <Modal visible={createTeamVisible} transparent animationType="fade" onRequestClose={() => setCreateTeamVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.challengeTitle}>Créer une équipe</Text>
            <TextInput value={teamName} onChangeText={setTeamName} placeholder="Nom de l’équipe" placeholderTextColor={theme.muted} maxLength={50} style={styles.teamInput} />
            <TextInput value={teamDescription} onChangeText={setTeamDescription} placeholder="Description et horaires de jeu" placeholderTextColor={theme.muted} maxLength={280} style={[styles.teamInput, styles.teamDescriptionInput]} multiline />
            <ActionButton label={teamBusy ? "Création…" : "Créer"} onPress={createTeam} />
            <Pressable onPress={() => setCreateTeamVisible(false)} style={styles.cancel}>
              <Text style={styles.cancelText}>Annuler</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {notice ? (
        <Pressable style={styles.toast} onPress={() => setNotice("")}>
          <Text style={styles.toastText}>{notice}  ×</Text>
        </Pressable>
      ) : null}
    </>
  );
}

type TeamSummary = {
  id: string;
  name: string;
  description: string;
  rank: string | null;
  role_needed: string | null;
  owner_username: string;
  member_count: number;
  joined: boolean;
};

const styles = StyleSheet.create({
  filterPanel: { gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: "#111619", padding: 14 },
  filterHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  filterHeadingActions: { flexDirection: "row", alignItems: "center", gap: 9 },
  filterTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  filterLabel: { width: 82, color: theme.muted, fontSize: 8, fontWeight: "700" },
  filterRow: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 8 },
  filterChoices: { flex: 1, minWidth: 0 },
  resultsBadge: { borderRadius: 16, backgroundColor: "#ffffff0d", paddingHorizontal: 9, paddingVertical: 5 },
  results: { color: "#d0d2d2", fontSize: 8, fontWeight: "600" },
  resetFilters: { minHeight: 26, justifyContent: "center", paddingHorizontal: 3 },
  resetFiltersText: { color: "#c4a8ff", fontSize: 8, fontWeight: "700" },
  section: { gap: 12 },
  playerList: { gap: 8 },
  empty: { color: theme.muted, fontSize: 10, paddingVertical: 18 },
  leaderboard: { overflow: "hidden", borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.surface },
  leaderRow: { minHeight: 55, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  leaderRank: { width: 25, color: theme.muted, fontSize: 10, fontWeight: "700" },
  leaderName: { flex: 1, gap: 4 },
  nameText: { color: theme.text, fontSize: 10, fontWeight: "700" },
  rankText: { color: theme.muted, fontSize: 8 },
  leaderScore: { color: theme.text, fontSize: 10, fontWeight: "700" },
  challenge: { gap: 9, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 15 },
  tournamentCard: { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 14 },
  tournamentCopy: { flex: 1, gap: 6 },
  eyebrow: { color: theme.muted, fontSize: 8, fontWeight: "700", letterSpacing: 1.3 },
  challengeTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  challengeBody: { color: theme.muted, fontSize: 10, lineHeight: 15 },
  safety: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  teamCard: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.surface, padding: 12 },
  teamInfo: { flex: 1, gap: 5 },
  teamName: { color: theme.text, fontSize: 11, fontWeight: "700" },
  teamMeta: { color: theme.muted, fontSize: 8 },
  teamDescription: { color: "#c5c8c8", fontSize: 9, lineHeight: 13 },
  accountHint: { color: theme.muted, fontSize: 8 },
  ownerBadge: { color: theme.muted, fontSize: 8, fontWeight: "700" },
  modalOverlay: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: "#000b" },
  modalCard: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: "#151a1d", padding: 18 },
  teamInput: { minHeight: 42, borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 10, fontSize: 10 },
  teamDescriptionInput: { minHeight: 76, paddingTop: 10, textAlignVertical: "top" },
  cancel: { alignItems: "center", padding: 8 },
  cancelText: { color: theme.muted, fontSize: 10 },
  toast: { position: "absolute", bottom: 15, right: 15, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.surfaceRaised, padding: 12 },
  toastText: { color: theme.text, fontSize: 10 },
});
