import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ReactNode } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ActionButton, FilterChips, Notice, Page } from "../../components/NexusUI";
import { RANKS, useNexus, type Rank } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

type TeamSize = (typeof TEAM_SIZES)[number];
type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];
type Region = (typeof REGIONS)[number];
type Visibility = "Public" | "Privé";

const TEAM_SIZES = ["5 contre 5 (standard)", "3 contre 3", "2 contre 2", "1 contre 1"] as const;
const TOURNAMENT_FORMATS = [
  "Élimination directe",
  "Double élimination",
  "Groupes puis élimination",
  "Championnat (toutes les équipes se rencontrent)",
] as const;
const REGIONS = ["Afrique", "Europe", "Asie", "Amérique"] as const;
const CAPACITIES = [8, 16, 32, 64] as const;
const MINIMUM_RANKS = ["Sans restriction", ...RANKS] as const;
const VISIBILITIES = ["Public", "Privé"] as const;

export default function CreateCompetitionScreen() {
  const router = useRouter();
  const { account, competitions, createCompetition } = useNexus();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [teamSize, setTeamSize] = useState<TeamSize>(TEAM_SIZES[0]);
  const [format, setFormat] = useState<TournamentFormat>(TOURNAMENT_FORMATS[0]);
  const [maxTeams, setMaxTeams] = useState<number>(16);
  const [region, setRegion] = useState<Region>("Afrique");
  const [minimumRank, setMinimumRank] = useState<Rank | "Sans restriction">("Sans restriction");
  const [startDate, setStartDate] = useState("");
  const [registrationDeadline, setRegistrationDeadline] = useState("");
  const [reward, setReward] = useState("");
  const [rules, setRules] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("Public");
  const [accessCode, setAccessCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit() {
    if (busy) return;
    if (!account) {
      setNotice("Connectez-vous depuis votre profil pour créer une compétition.");
      return;
    }
    const cleanTitle = title.trim();
    const cleanRules = rules.trim();
    if (!cleanTitle || !cleanRules) {
      setNotice("Renseignez le nom et les règles obligatoires du tournoi.");
      return;
    }
    if (!isValidSchedule(startDate, registrationDeadline)) {
      setNotice("Vérifiez les dates : elles doivent être valides, futures et la fin des inscriptions doit précéder le tournoi.");
      return;
    }
    if (visibility === "Privé" && !accessCode.trim()) {
      setNotice("Ajoutez un code d’accès pour un tournoi privé.");
      return;
    }

    setBusy(true);
    setNotice("");
    try {
      await createCompetition({
        title: cleanTitle,
        description: description.trim(),
        teamSize,
        format,
        maxTeams,
        region,
        minimumRank,
        startDate,
        registrationDeadline,
        reward: reward.trim(),
        rules: cleanRules,
        visibility,
        accessCode: visibility === "Privé" ? accessCode.trim() : undefined,
      });
      setTitle("");
      setDescription("");
      setRules("");
      setReward("");
      setAccessCode("");
      setNotice("Compétition enregistrée dans Neon, en attente de validation.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d’enregistrer la compétition.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page maxWidth={820}>
      <View style={styles.pageHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour à la communauté"
          onPress={() => router.canGoBack() ? router.back() : router.replace("/community")}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={19} color={theme.text} />
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>COMMUNAUTÉ NEXUS</Text>
          <Text style={styles.title}>Créer une compétition</Text>
          <Text style={styles.subtitle}>Configurez le tournoi et envoyez-le pour validation.</Text>
        </View>
      </View>

      {notice ? <Notice>{notice}</Notice> : null}
      {!account ? <Notice>Connectez-vous pour enregistrer une compétition dans Neon.</Notice> : null}

      <View style={styles.formCard}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informations générales</Text>
          <Field label="Nom du tournoi *">
            <TextInput value={title} onChangeText={setTitle} placeholder="Nom du tournoi" placeholderTextColor={theme.muted} style={styles.input} maxLength={80} />
          </Field>
          <Field label="Description">
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Présentez votre tournoi aux joueurs."
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.multiline]}
              maxLength={500}
              multiline
              textAlignVertical="top"
            />
          </Field>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Format du tournoi</Text>
          <Field label="Mode de jeu">
            <FilterChips options={TEAM_SIZES} selected={teamSize} onSelect={(value) => setTeamSize(value as TeamSize)} />
          </Field>
          <Field label="Format de compétition">
            <FilterChips options={TOURNAMENT_FORMATS} selected={format} onSelect={(value) => setFormat(value as TournamentFormat)} />
          </Field>
          <Field label="Nombre maximum d’équipes">
            <FilterChips options={CAPACITIES.map(String)} selected={String(maxTeams)} onSelect={(value) => setMaxTeams(Number(value))} />
          </Field>
          <Field label="Région">
            <FilterChips options={REGIONS} selected={region} onSelect={(value) => setRegion(value as Region)} />
          </Field>
          <Field label="Rang minimum">
            <FilterChips options={MINIMUM_RANKS} selected={minimumRank} onSelect={(value) => setMinimumRank(value as Rank | "Sans restriction")} />
          </Field>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Calendrier et règlement</Text>
          <Field label="Date de début *">
            <TextInput value={startDate} onChangeText={setStartDate} placeholder="AAAA-MM-JJ" placeholderTextColor={theme.muted} style={styles.input} maxLength={10} keyboardType="numbers-and-punctuation" />
          </Field>
          <Field label="Fin des inscriptions *">
            <TextInput value={registrationDeadline} onChangeText={setRegistrationDeadline} placeholder="AAAA-MM-JJ" placeholderTextColor={theme.muted} style={styles.input} maxLength={10} keyboardType="numbers-and-punctuation" />
          </Field>
          <Field label="Récompenses (facultatif)">
            <TextInput
              value={reward}
              onChangeText={setReward}
              placeholder="Décrivez les récompenses..."
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.multiline]}
              maxLength={300}
              multiline
              textAlignVertical="top"
            />
            <Text style={styles.helpText}>Aucun pari ni droit de participation payant.</Text>
          </Field>
          <Field label="Règles du tournoi *">
            <TextInput
              value={rules}
              onChangeText={setRules}
              placeholder="Décrivez les règles, les conditions et le déroulement."
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.rulesInput]}
              maxLength={1500}
              multiline
              textAlignVertical="top"
            />
          </Field>
        </View>

        <View style={styles.section}>
          <Field label="Visibilité">
            <FilterChips options={VISIBILITIES} selected={visibility} onSelect={(value) => setVisibility(value as Visibility)} />
            <Text style={styles.helpText}>Public : visible par tous. Privé : accès sur invitation ou code.</Text>
          </Field>
          {visibility === "Privé" ? (
            <Field label="Code d’accès *">
              <TextInput value={accessCode} onChangeText={setAccessCode} placeholder="Code d’accès au tournoi" placeholderTextColor={theme.muted} style={styles.input} maxLength={32} autoCapitalize="none" />
            </Field>
          ) : null}
        </View>

        <View style={styles.paymentNotice}>
          <Text style={styles.helpText}>
            La compétition sera en attente de validation. Le paiement Wave et le dépôt de justificatif ne sont pas intégrés; aucun paiement ne sera demandé.
          </Text>
        </View>
        <ActionButton label={busy ? "Enregistrement…" : "Enregistrer dans Neon"} onPress={() => void submit()} />
      </View>

      {competitions.length ? (
        <View style={styles.competitionList}>
          <Text style={styles.sectionTitle}>Vos compétitions</Text>
          {competitions.map((competition) => (
            <View key={competition.id} style={styles.competitionCard}>
              <Text style={styles.competitionTitle}>{competition.title}</Text>
              <Text style={styles.helpText}>En attente de validation · Non publié · {competition.visibility}</Text>
              <Text style={styles.helpText}>{competition.format} · {competition.maxTeams} équipes · {competition.region}</Text>
              <Text style={styles.helpText}>Début : {competition.startDate} · Inscriptions jusqu’au {competition.registrationDeadline}</Text>
              <Text style={styles.helpText}>Rang minimum : {competition.minimumRank} · Récompense : {competition.reward || "Aucune précisée"}</Text>
              <Text style={styles.helpText}>{competition.description || competition.rules}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Page>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function parseIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function isValidSchedule(start: string, registrationDeadline: string) {
  const startDate = parseIsoDate(start);
  const deadline = parseIsoDate(registrationDeadline);
  if (!startDate || !deadline) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return startDate >= today && deadline >= today && deadline <= startDate;
}

const styles = StyleSheet.create({
  pageHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 4 },
  backButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface },
  heading: { flex: 1, gap: 5 },
  eyebrow: { color: theme.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.4 },
  title: { color: theme.text, fontSize: 25, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: theme.muted, fontSize: 11, lineHeight: 16 },
  formCard: { gap: 20, borderWidth: 1, borderColor: theme.border, borderRadius: 16, backgroundColor: theme.surface, padding: 18 },
  section: { gap: 14, paddingBottom: 4 },
  sectionTitle: { color: theme.text, fontSize: 13, fontWeight: "700" },
  field: { gap: 8 },
  fieldLabel: { color: "#d0d2d2", fontSize: 10, fontWeight: "600" },
  input: { minHeight: 42, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 12, fontSize: 11 },
  multiline: { minHeight: 76, paddingTop: 10 },
  rulesInput: { minHeight: 116, paddingTop: 10 },
  helpText: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  paymentNotice: { borderWidth: 1, borderColor: "#51446f", borderRadius: 9, backgroundColor: "#191522", padding: 12 },
  competitionList: { gap: 12 },
  competitionCard: { gap: 6, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 13 },
  competitionTitle: { color: theme.text, fontSize: 12, fontWeight: "700" },
});
