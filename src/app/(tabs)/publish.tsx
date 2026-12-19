import { useState } from "react";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  ActionButton,
  FilterChips,
  Notice,
  Page,
  PageHeading,
} from "../../components/NexusUI";
import { useNexus, RANKS, type MediaKind, type PostKind, type Rank } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

type SelectedMedia = { uri: string; kind: MediaKind };
type EditorMode = "publication" | "competition";
type TournamentTeamSize = (typeof TOURNAMENT_TEAM_SIZES)[number];
type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];
type TournamentRegion = (typeof TOURNAMENT_REGIONS)[number];
type TournamentVisibility = "Public" | "Privé";

const TOURNAMENT_TEAM_SIZES = ["5 contre 5 (standard)", "3 contre 3", "2 contre 2", "1 contre 1"] as const;
const TOURNAMENT_FORMATS = [
  "Élimination directe",
  "Double élimination",
  "Groupes puis élimination",
  "Championnat (toutes les équipes se rencontrent)",
] as const;
const TOURNAMENT_REGIONS = ["Afrique", "Europe", "Asie", "Amérique"] as const;
const TOURNAMENT_CAPACITIES = [8, 16, 32, 64] as const;
const MINIMUM_RANKS = ["Sans restriction", ...RANKS] as const;
const TOURNAMENT_VISIBILITIES = ["Public", "Privé"] as const;
const EMOJI_OPTIONS = ["🎮", "🔥", "✨", "🏆", "💜", "👏"] as const;

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={styles.preview} contentFit="contain" nativeControls playsInline />;
}

export default function PublishScreen() {
  const router = useRouter();
  const { addPost, account, competitions, createCompetition: saveCompetition } = useNexus();
  const [editorMode, setEditorMode] = useState<EditorMode>("publication");
  const [kind, setKind] = useState<PostKind>("Moment");
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [emoji, setEmoji] = useState("");
  const [collaboratorsInput, setCollaboratorsInput] = useState("");
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [hero, setHero] = useState("");
  const [buildItems, setBuildItems] = useState("");
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [notice, setNotice] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [competitionTitle, setCompetitionTitle] = useState("");
  const [competitionDescription, setCompetitionDescription] = useState("");
  const [teamSize, setTeamSize] = useState<TournamentTeamSize>(TOURNAMENT_TEAM_SIZES[0]);
  const [tournamentFormat, setTournamentFormat] = useState<TournamentFormat>(TOURNAMENT_FORMATS[0]);
  const [maxTeams, setMaxTeams] = useState<number>(16);
  const [region, setRegion] = useState<TournamentRegion>("Afrique");
  const [minimumRank, setMinimumRank] = useState<Rank | "Sans restriction">("Sans restriction");
  const [startDate, setStartDate] = useState("");
  const [registrationDeadline, setRegistrationDeadline] = useState("");
  const [reward, setReward] = useState("");
  const [rules, setRules] = useState("");
  const [visibility, setVisibility] = useState<TournamentVisibility>("Public");
  const [accessCode, setAccessCode] = useState("");
  const [isSavingCompetition, setIsSavingCompetition] = useState(false);

  async function pickMedia() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice("Autorisez l’accès à votre galerie pour choisir un média.");
        return;
      }

      const mediaTypes: ("images" | "videos")[] =
        kind === "Vidéo" ? ["videos"] : kind === "Moment" ? ["images"] : ["images", "videos"];
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes,
        allowsEditing: false,
        quality: 0.9,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 50 * 1024 * 1024) {
        setNotice("Le fichier doit faire moins de 50 Mo pour cette maquette.");
        return;
      }
      setMedia({
        uri: asset.uri,
        kind: asset.type === "video" || asset.mimeType?.startsWith("video/") ? "video" : "image",
      });
      setNotice("");
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible d’ouvrir la galerie : ${error.message}` : "Impossible d’ouvrir la galerie.");
    }
  }

  async function publish() {
    if (isPublishing) return;
    const text = caption.trim();
    if (!text) {
      setNotice("Ajoutez une légende avant de publier.");
      return;
    }
    if ((kind === "Moment" && media?.kind !== "image") || (kind === "Vidéo" && media?.kind !== "video")) {
      setNotice(kind === "Vidéo" ? "Choisissez une vidéo pour ce format." : "Choisissez une image pour ce moment.");
      return;
    }
    if (kind === "Build" && (!hero.trim() || !buildItems.trim())) {
      setNotice("Ajoutez le héros et les éléments du build.");
      return;
    }
    const collaborators = parseCollaborators(collaboratorsInput);
    if (!collaborators) {
      setNotice("Ajoutez jusqu’à cinq pseudos valides et distincts, séparés par des virgules.");
      return;
    }

    try {
      setIsPublishing(true);
      await addPost({
        kind,
        caption: text,
        location: location.trim() || undefined,
        emoji: emoji.trim() || undefined,
        collaborators,
        commentsEnabled,
        rank: "Mythique",
        role: "Jungle",
        mediaUri: media?.uri,
        mediaKind: media?.kind,
        hero: kind === "Build" ? hero.trim() : undefined,
        buildItems: kind === "Build" ? buildItems.trim() : undefined,
      });
      setCaption("");
      setLocation("");
      setEmoji("");
      setCollaboratorsInput("");
      setCommentsEnabled(true);
      setHero("");
      setBuildItems("");
      setMedia(null);
      setKind("Moment");
      setNotice(account ? "Publication enregistrée sur Neon." : "Publication ajoutée au fil local de démonstration.");
      router.replace("/");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible de publier.");
    } finally {
      setIsPublishing(false);
    }
  }

  async function submitCompetition() {
    if (isSavingCompetition) return;
    if (!account) {
      setNotice("Connectez-vous pour enregistrer une compétition dans Neon.");
      return;
    }
    const title = competitionTitle.trim();
    const description = competitionDescription.trim();
    const tournamentRules = rules.trim();
    if (!title || !tournamentRules) {
      setNotice("Renseignez le nom et les règles obligatoires du tournoi.");
      return;
    }
    if (!isValidTournamentSchedule(startDate, registrationDeadline)) {
      setNotice("Vérifiez les dates : elles doivent être valides, futures et la fin des inscriptions doit précéder le tournoi.");
      return;
    }
    if (visibility === "Privé" && !accessCode.trim()) {
      setNotice("Ajoutez un code d’accès pour un tournoi privé.");
      return;
    }
    try {
      setIsSavingCompetition(true);
      await saveCompetition({
        title,
        description,
        teamSize,
        format: tournamentFormat,
        maxTeams,
        region,
        minimumRank,
        startDate,
        registrationDeadline,
        reward: reward.trim(),
        rules: tournamentRules,
        visibility,
        accessCode: visibility === "Privé" ? accessCode.trim() : undefined,
      });
      setCompetitionTitle("");
      setCompetitionDescription("");
      setRules("");
      setReward("");
      setAccessCode("");
      setNotice("Compétition enregistrée dans Neon, en attente de validation.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Impossible d’enregistrer la compétition.");
    } finally {
      setIsSavingCompetition(false);
    }
  }

  return (
    <Page reserveRightRail>
      <PageHeading
        eyebrow="VOTRE EXPÉRIENCE, VOTRE COMMUNAUTÉ"
        title="Éditeur."
        subtitle="Publiez dans le fil ou créez une compétition communautaire."
      />
      <View style={styles.modeSelector}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: editorMode === "publication" }}
          onPress={() => {
            setEditorMode("publication");
            setNotice("");
          }}
          style={[styles.modeCard, editorMode === "publication" && styles.modeCardSelected]}
        >
          <Ionicons
            name="document-text-outline"
            size={22}
            color={editorMode === "publication" ? "#b99aff" : theme.muted}
          />
          <Text style={styles.modeCardTitle}>Publication</Text>
          <Text style={styles.modeCardSubtitle}>Moment, vidéo ou build dans le fil.</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: editorMode === "competition" }}
          onPress={() => {
            setEditorMode("competition");
            setNotice("");
          }}
          style={[styles.modeCard, editorMode === "competition" && styles.modeCardSelected]}
        >
          <Ionicons
            name="trophy-outline"
            size={22}
            color={editorMode === "competition" ? "#b99aff" : theme.muted}
          />
          <Text style={styles.modeCardTitle}>Création de compétition</Text>
          <Text style={styles.modeCardSubtitle}>Organisez un tournoi communautaire.</Text>
        </Pressable>
      </View>
      <View style={styles.editorContent}>
        {notice ? <Notice>{notice}</Notice> : null}
        {editorMode === "publication" ? (
      <View style={styles.formCard}>
        <Text style={styles.label}>Format de publication</Text>
        <FilterChips options={["Moment", "Vidéo", "Build"]} selected={kind} onSelect={(value) => {
          setKind(value as PostKind);
          setMedia(null);
        }} />

        <Text style={styles.label}>{kind === "Vidéo" ? "Vidéo" : "Image ou vidéo"}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={pickMedia}
          style={({ pressed }) => [styles.uploadZone, pressed && styles.pressed]}
        >
          <Text style={styles.uploadIcon}>{media ? "✓" : "＋"}</Text>
          <Text style={styles.uploadTitle}>
            {media ? "Média sélectionné" : "Choisir depuis votre appareil"}
          </Text>
          <Text style={styles.uploadSubtitle}>Images et vidéos · 50 Mo maximum</Text>
        </Pressable>
        {media ? (
          media.kind === "video" ? (
            <VideoPreview uri={media.uri} />
          ) : (
            <Image source={{ uri: media.uri }} style={styles.preview} resizeMode="cover" />
          )
        ) : null}

        {kind === "Build" ? (
          <>
            <TextInput
              value={hero}
              onChangeText={setHero}
              placeholder="Héros / personnage"
              placeholderTextColor={theme.muted}
              style={styles.input}
              maxLength={60}
            />
            <TextInput
              value={buildItems}
              onChangeText={setBuildItems}
              placeholder="Équipement, compétences, stratégie..."
              placeholderTextColor={theme.muted}
              style={styles.input}
              maxLength={180}
            />
          </>
        ) : null}

        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="Partagez votre stratégie, votre moment fort ou votre recherche d’équipe..."
          placeholderTextColor={theme.muted}
          style={[styles.input, styles.captionInput]}
          multiline
          maxLength={280}
          textAlignVertical="top"
        />
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Localisation (facultatif)</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Ex. Paris, France"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={80}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Émojis (facultatif)</Text>
          <View style={styles.emojiPalette}>
            {EMOJI_OPTIONS.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityLabel={`Ajouter ${option}`}
                accessibilityState={{ selected: emoji.includes(option) }}
                onPress={() => setEmoji((current) => current.includes(option)
                  ? current.replace(option, "")
                  : `${current}${option}`)}
                style={[styles.emojiButton, emoji.includes(option) && styles.emojiButtonSelected]}
              >
                <Text style={styles.emojiText}>{option}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={emoji}
            onChangeText={setEmoji}
            placeholder="Vous pouvez aussi saisir vos émojis"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={16}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Collaborateurs (facultatif)</Text>
          <TextInput
            value={collaboratorsInput}
            onChangeText={setCollaboratorsInput}
            placeholder="pseudo1, pseudo2"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={165}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.footnote}>Jusqu’à 5 pseudos séparés par des virgules. Les comptes doivent exister pour une publication connectée.</Text>
        </View>
        <View style={styles.fieldGroup}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: commentsEnabled }}
            onPress={() => setCommentsEnabled((enabled) => !enabled)}
            style={styles.commentsToggle}
          >
            <Ionicons
              name={commentsEnabled ? "checkbox" : "square-outline"}
              size={18}
              color={commentsEnabled ? "#b99aff" : theme.muted}
            />
            <Text style={styles.label}>Autoriser les commentaires</Text>
          </Pressable>
          <Text style={styles.footnote}>
            Désactivez cette option pour empêcher l’ajout de nouveaux commentaires.
          </Text>
        </View>
        <View style={styles.publishFooter}>
          <Text style={styles.counter}>{caption.length} / 280 · {account ? "Compte connecté" : "Démo locale"}</Text>
          <ActionButton label={isPublishing ? "Téléversement…" : "Partager →"} onPress={publish} />
        </View>
        <Text style={styles.footnote}>
          {account
            ? "Les médias sont téléversés sur Cloudinary et leurs liens enregistrés avec votre publication."
            : "Sans compte connecté, la publication et son média restent dans la démonstration locale."}
        </Text>
      </View>
      ) : (
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>NEXUS TOURNAMENTS · NOUVELLE COMPÉTITION</Text>
          <Text style={styles.tournamentSubtitle}>CREATE YOUR OWN COMPETITION</Text>
          <Text style={styles.sectionLabel}>01 — Informations générales</Text>
          <Text style={styles.label}>Nom du tournoi *</Text>
          <TextInput
            value={competitionTitle}
            onChangeText={setCompetitionTitle}
            placeholder="Nom du tournoi"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={80}
          />
          <Text style={styles.label}>Description du tournoi</Text>
          <TextInput
            value={competitionDescription}
            onChangeText={setCompetitionDescription}
            placeholder="Présentez votre tournoi aux joueurs."
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.captionInput]}
            multiline
            maxLength={500}
            textAlignVertical="top"
          />

          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>02 — Configuration du tournoi</Text>
            <Text style={styles.label}>Mode de jeu *</Text>
            <FilterChips
              options={TOURNAMENT_TEAM_SIZES}
              selected={teamSize}
              onSelect={(value) => setTeamSize(value as TournamentTeamSize)}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Format de compétition *</Text>
            <FilterChips
              options={TOURNAMENT_FORMATS}
              selected={tournamentFormat}
              onSelect={(value) => setTournamentFormat(value as TournamentFormat)}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nombre maximum d’équipes *</Text>
            <FilterChips
              options={TOURNAMENT_CAPACITIES.map(String)}
              selected={String(maxTeams)}
              onSelect={(value) => setMaxTeams(Number(value))}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>03 — Conditions de participation</Text>
            <Text style={styles.label}>Serveur / région</Text>
            <FilterChips
              options={TOURNAMENT_REGIONS}
              selected={region}
              onSelect={(value) => setRegion(value as TournamentRegion)}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Rang minimum</Text>
            <FilterChips
              options={MINIMUM_RANKS}
              selected={minimumRank}
              onSelect={(value) => setMinimumRank(value as Rank | "Sans restriction")}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>04 — Calendrier</Text>
            <Text style={styles.label}>Date de début *</Text>
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="AAAA-MM-JJ"
              placeholderTextColor={theme.muted}
              style={styles.input}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
            />
            <Text style={styles.label}>Fin des inscriptions *</Text>
            <TextInput
              value={registrationDeadline}
              onChangeText={setRegistrationDeadline}
              placeholder="AAAA-MM-JJ"
              placeholderTextColor={theme.muted}
              style={styles.input}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>05 — Récompenses</Text>
            <Text style={styles.label}>Récompenses prévues (facultatif)</Text>
            <TextInput
              value={reward}
              onChangeText={setReward}
              placeholder="Décrivez les récompenses..."
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.captionInput]}
              multiline
              maxLength={300}
              textAlignVertical="top"
            />
            <Text style={styles.footnote}>
              Les récompenses et leurs conditions devront être clairement précisées. Aucun pari ni droit de participation payant.
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>06 — Règlement</Text>
            <Text style={styles.label}>Règles du tournoi *</Text>
            <TextInput
              value={rules}
              onChangeText={setRules}
              placeholder="Décrivez les règles, les conditions et le déroulement."
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.captionInput]}
              multiline
              maxLength={1500}
              textAlignVertical="top"
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Visibilité du tournoi *</Text>
            <FilterChips
              options={TOURNAMENT_VISIBILITIES}
              selected={visibility}
              onSelect={(value) => setVisibility(value as TournamentVisibility)}
            />
            <Text style={styles.footnote}>
              Public : visible par tous les joueurs. Privé : accès sur invitation ou code.
            </Text>
            {visibility === "Privé" ? (
              <TextInput
                value={accessCode}
                onChangeText={setAccessCode}
                placeholder="Code d’accès au tournoi"
                placeholderTextColor={theme.muted}
                style={styles.input}
                maxLength={32}
                autoCapitalize="none"
              />
            ) : null}
          </View>

          <View style={styles.paymentCard}>
            <Text style={styles.sectionLabel}>Validation</Text>
            <Text style={styles.footnote}>
              Le paiement Wave et le dépôt de justificatif ne sont pas encore intégrés. Aucun paiement ne sera demandé; la compétition restera en attente de validation.
            </Text>
          </View>

          <ActionButton
            label={isSavingCompetition ? "Enregistrement…" : "Enregistrer dans Neon"}
            onPress={submitCompetition}
          />
          {competitions.map((competition) => (
            <View key={competition.id} style={styles.competitionPreview}>
              <Text style={styles.competitionPreviewTitle}>{competition.title}</Text>
              <Text style={styles.footnote}>
                En attente de validation · Non publié · {competition.visibility}
              </Text>
              <Text style={styles.footnote}>
                {competition.format} · {competition.maxTeams} équipes · {competition.region}
              </Text>
              <Text style={styles.footnote}>
                Début : {competition.startDate} · Inscriptions jusqu’au {competition.registrationDeadline}
              </Text>
              <Text style={styles.footnote}>
                Rang minimum : {competition.minimumRank} · Récompense : {competition.reward || "Aucune précisée"}
              </Text>
              <Text style={styles.footnote}>{competition.description || competition.rules}</Text>
            </View>
          ))}
        </View>
        )}
      </View>
    </Page>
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

function isValidTournamentSchedule(start: string, registrationDeadline: string) {
  const startDate = parseIsoDate(start);
  const deadline = parseIsoDate(registrationDeadline);
  if (!startDate || !deadline) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return startDate >= today && deadline >= today && deadline <= startDate;
}

function parseCollaborators(value: string): string[] | null {
  const usernames = value
    .split(",")
    .map((username) => username.trim().replace(/^@/, ""))
    .filter(Boolean);
  const normalized = usernames.map((username) => username.toLowerCase());
  if (
    usernames.length > 5
    || usernames.some((username) => !/^[a-zA-Z0-9_.]{2,30}$/.test(username))
    || new Set(normalized).size !== normalized.length
  ) {
    return null;
  }
  return normalized;
}

const styles = StyleSheet.create({
  editorContent: { gap: 14 },
  modeSelector: { flexDirection: "row", gap: 10 },
  modeCard: { flex: 1, minHeight: 116, gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 14 },
  modeCardSelected: { borderColor: "#b99aff", backgroundColor: "#1d1828" },
  modeCardTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  modeCardSubtitle: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  formCard: { gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 11, backgroundColor: theme.surface, padding: 16 },
  sectionTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
  tournamentSubtitle: { color: theme.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.2 },
  sectionLabel: { color: "#b99aff", fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  label: { color: "#c5c8c8", fontSize: 10, fontWeight: "700" },
  uploadZone: { minHeight: 125, alignItems: "center", justifyContent: "center", gap: 7, borderWidth: 1, borderStyle: "dashed", borderColor: "#555d60", borderRadius: 8, padding: 15 },
  uploadIcon: { color: theme.text, fontSize: 23 },
  uploadTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  uploadSubtitle: { color: theme.muted, fontSize: 9 },
  preview: { width: "100%", aspectRatio: 1.15, borderRadius: 8, backgroundColor: "#090c0e" },
  fieldGroup: { gap: 8 },
  input: { minHeight: 42, borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 11, fontSize: 11 },
  captionInput: { minHeight: 94, paddingTop: 11 },
  emojiPalette: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  emojiButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background },
  emojiButtonSelected: { borderColor: "#b99aff", backgroundColor: "#1d1828" },
  emojiText: { fontSize: 16 },
  commentsToggle: { flexDirection: "row", alignItems: "center", gap: 8 },
  paymentCard: { gap: 10, borderWidth: 1, borderColor: "#51446f", borderRadius: 9, backgroundColor: "#191522", padding: 13 },
  publishFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  counter: { flex: 1, color: theme.muted, fontSize: 9, lineHeight: 14 },
  footnote: { color: theme.muted, fontSize: 8, lineHeight: 13 },
  competitionPreview: { gap: 6, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.background, padding: 12 },
  competitionPreviewTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  pressed: { opacity: 0.75 },
});
