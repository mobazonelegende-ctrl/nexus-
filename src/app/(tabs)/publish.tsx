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
import { useNexus, ROLES, type MediaKind, type PostKind, type Role } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

type SelectedMedia = { uri: string; kind: MediaKind };
type EditorMode = "publication" | "competition";
type CompetitionMode = "Classique" | "Draft" | "Brawl";
type TeamFormat = "1v1" | "2v2" | "5v5";
type LocalCompetition = {
  title: string;
  mode: CompetitionMode;
  role: Role;
  teamFormat: TeamFormat;
  deadline: string;
  reward: string;
  description: string;
};

const COMPETITION_MODES: readonly CompetitionMode[] = ["Classique", "Draft", "Brawl"];
const TEAM_FORMATS: readonly TeamFormat[] = ["1v1", "2v2", "5v5"];

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={styles.preview} contentFit="contain" nativeControls playsInline />;
}

export default function PublishScreen() {
  const router = useRouter();
  const { addPost, account } = useNexus();
  const [editorMode, setEditorMode] = useState<EditorMode>("publication");
  const [kind, setKind] = useState<PostKind>("Moment");
  const [caption, setCaption] = useState("");
  const [hero, setHero] = useState("");
  const [buildItems, setBuildItems] = useState("");
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [notice, setNotice] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [competitionTitle, setCompetitionTitle] = useState("");
  const [competitionMode, setCompetitionMode] = useState<CompetitionMode>("Classique");
  const [competitionRole, setCompetitionRole] = useState<Role>("Jungle");
  const [teamFormat, setTeamFormat] = useState<TeamFormat>("5v5");
  const [deadline, setDeadline] = useState("");
  const [reward, setReward] = useState("");
  const [competitionDescription, setCompetitionDescription] = useState("");
  const [createdCompetition, setCreatedCompetition] = useState<LocalCompetition | null>(null);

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

    try {
      setIsPublishing(true);
      await addPost({
        kind,
        caption: text,
        rank: "Mythique",
        role: "Jungle",
        mediaUri: media?.uri,
        mediaKind: media?.kind,
        hero: kind === "Build" ? hero.trim() : undefined,
        buildItems: kind === "Build" ? buildItems.trim() : undefined,
      });
      setCaption("");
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

  function createCompetition() {
    const title = competitionTitle.trim();
    const competitionReward = reward.trim();
    const description = competitionDescription.trim();
    if (!title || !competitionReward || !description) {
      setNotice("Renseignez le titre, la récompense et la description de la compétition.");
      return;
    }
    if (!isValidFutureDate(deadline)) {
      setNotice("Choisissez une date limite valide (aujourd’hui ou après), au format AAAA-MM-JJ.");
      return;
    }

    setCreatedCompetition({
      title,
      mode: competitionMode,
      role: competitionRole,
      teamFormat,
      deadline,
      reward: competitionReward,
      description,
    });
    setNotice("Compétition créée en démo locale.");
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
          <Text style={styles.label}>Titre de la compétition</Text>
          <TextInput
            value={competitionTitle}
            onChangeText={setCompetitionTitle}
            placeholder="Ex. Coupe NEXUS du week-end"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={80}
          />

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Mode de jeu</Text>
            <FilterChips
              options={COMPETITION_MODES}
              selected={competitionMode}
              onSelect={(value) => setCompetitionMode(value as CompetitionMode)}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Rôle recherché</Text>
            <FilterChips
              options={ROLES}
              selected={competitionRole}
              onSelect={(value) => setCompetitionRole(value as Role)}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Format d’équipe</Text>
            <FilterChips
              options={TEAM_FORMATS}
              selected={teamFormat}
              onSelect={(value) => setTeamFormat(value as TeamFormat)}
            />
          </View>

          <Text style={styles.label}>Date limite d’inscription</Text>
          <TextInput
            value={deadline}
            onChangeText={setDeadline}
            placeholder="AAAA-MM-JJ"
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={10}
            keyboardType="numbers-and-punctuation"
          />

          <Text style={styles.label}>Récompense</Text>
          <TextInput
            value={reward}
            onChangeText={setReward}
            placeholder="Ex. Titre de champion, points..."
            placeholderTextColor={theme.muted}
            style={styles.input}
            maxLength={100}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            value={competitionDescription}
            onChangeText={setCompetitionDescription}
            placeholder="Présentez les règles et les conditions de participation."
            placeholderTextColor={theme.muted}
            style={[styles.input, styles.captionInput]}
            multiline
            maxLength={500}
            textAlignVertical="top"
          />

          <ActionButton label="Créer la compétition · Démo locale" onPress={createCompetition} />
          <Text style={styles.footnote}>
            La compétition est enregistrée localement pour cette démonstration.
          </Text>
          {createdCompetition ? (
            <View style={styles.competitionPreview}>
              <Text style={styles.competitionPreviewTitle}>{createdCompetition.title}</Text>
              <Text style={styles.footnote}>
                {createdCompetition.mode} · {createdCompetition.role} · {createdCompetition.teamFormat}
              </Text>
              <Text style={styles.footnote}>
                Inscription jusqu’au {createdCompetition.deadline} · Récompense : {createdCompetition.reward}
              </Text>
              <Text style={styles.footnote}>{createdCompetition.description}</Text>
            </View>
          ) : null}
        </View>
      )}
    </Page>
  );
}

function isValidFutureDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date >= today;
}

const styles = StyleSheet.create({
  modeSelector: { flexDirection: "row", gap: 10 },
  modeCard: { flex: 1, minHeight: 116, gap: 8, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surface, padding: 14 },
  modeCardSelected: { borderColor: "#b99aff", backgroundColor: "#1d1828" },
  modeCardTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  modeCardSubtitle: { color: theme.muted, fontSize: 9, lineHeight: 14 },
  formCard: { gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 11, backgroundColor: theme.surface, padding: 16 },
  label: { color: "#c5c8c8", fontSize: 10, fontWeight: "700" },
  uploadZone: { minHeight: 125, alignItems: "center", justifyContent: "center", gap: 7, borderWidth: 1, borderStyle: "dashed", borderColor: "#555d60", borderRadius: 8, padding: 15 },
  uploadIcon: { color: theme.text, fontSize: 23 },
  uploadTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  uploadSubtitle: { color: theme.muted, fontSize: 9 },
  preview: { width: "100%", aspectRatio: 1.15, borderRadius: 8, backgroundColor: "#090c0e" },
  fieldGroup: { gap: 8 },
  input: { minHeight: 42, borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 11, fontSize: 11 },
  captionInput: { minHeight: 94, paddingTop: 11 },
  publishFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  counter: { flex: 1, color: theme.muted, fontSize: 9, lineHeight: 14 },
  footnote: { color: theme.muted, fontSize: 8, lineHeight: 13 },
  competitionPreview: { gap: 6, borderWidth: 1, borderColor: theme.border, borderRadius: 8, backgroundColor: theme.background, padding: 12 },
  competitionPreviewTitle: { color: theme.text, fontSize: 11, fontWeight: "700" },
  pressed: { opacity: 0.75 },
});
