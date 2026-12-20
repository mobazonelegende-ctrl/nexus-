import { useState } from "react";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import { FilterChips, Notice, Page, PageHeading } from "../../components/NexusUI";
import { useNexus, type MediaKind, type PostKind } from "../../context/NexusContext";
import { usePersonalProfile } from "../../context/PersonalProfileContext";
import { theme } from "../../constants/theme";

type SelectedMedia = { uri: string; kind: MediaKind };

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      style={[styles.preview, styles.videoPreview]}
      contentFit="contain"
      nativeControls
      playsInline
    />
  );
}

export default function PublishScreen() {
  const router = useRouter();
  const { addPost, account } = useNexus();
  const { profile } = usePersonalProfile();
  const [kind, setKind] = useState<PostKind>("Moment");
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [hero, setHero] = useState("");
  const [buildItems, setBuildItems] = useState("");
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [notice, setNotice] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  async function pickMedia() {
    setNotice("");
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
        setNotice("Le fichier ne peut pas dépasser 50 Mo.");
        return;
      }
      setMedia({
        uri: asset.uri,
        kind: asset.type === "video" || asset.mimeType?.startsWith("video/") ? "video" : "image",
      });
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
    if (media?.kind === "video" && !account) {
      setNotice("Connectez-vous pour héberger durablement une vidéo avant de la publier.");
      return;
    }
    if (kind === "Build" && (!hero.trim() || !buildItems.trim())) {
      setNotice("Ajoutez le héros et les éléments du build.");
      return;
    }

    try {
      setIsPublishing(true);
      setNotice("");
      await addPost({
        kind,
        caption: text,
        location: location.trim() || undefined,
        commentsEnabled,
        rank: "Mythique",
        role: "Jungle",
        mediaUri: media?.uri,
        mediaKind: media?.kind,
        hero: kind === "Build" ? hero.trim() : undefined,
        buildItems: kind === "Build" ? buildItems.trim() : undefined,
        localAuthor: account ? undefined : {
          id: "alex.morgan",
          username: profile.username,
          avatar: profile.photoUri,
        },
      });
      setCaption("");
      setLocation("");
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

  return (
    <Page maxWidth={760}>
      <View style={styles.editor}>
        <PageHeading
          eyebrow="PARTAGEZ AVEC LA COMMUNAUTÉ"
          title="Éditeur."
          subtitle="Un média, une légende, et votre publication est prête."
        />

        {notice ? <Notice>{notice}</Notice> : null}

        <View style={styles.formCard}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Format</Text>
            <FilterChips
              options={["Moment", "Vidéo", "Build"]}
              selected={kind}
              onSelect={(value) => {
                setKind(value as PostKind);
                setMedia(null);
                setNotice("");
              }}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{kind === "Vidéo" ? "Vidéo" : "Média"}</Text>
            {media ? (
              <View style={styles.mediaFrame}>
                {media.kind === "video" ? (
                  <VideoPreview uri={media.uri} />
                ) : (
                  <Image source={{ uri: media.uri }} style={styles.preview} resizeMode="cover" />
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retirer le média"
                  onPress={() => setMedia(null)}
                  style={styles.removeMedia}
                >
                  <Ionicons name="close" size={18} color={theme.white} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remplacer le média"
                  onPress={() => void pickMedia()}
                  style={styles.replaceMedia}
                >
                  <Ionicons name="images-outline" size={15} color={theme.white} />
                  <Text style={styles.replaceMediaText}>Remplacer</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choisir un média depuis votre appareil"
                onPress={() => void pickMedia()}
                style={({ pressed }) => [styles.uploadZone, pressed && styles.pressed]}
              >
                <View style={styles.uploadIcon}>
                  <Ionicons name="cloud-upload-outline" size={23} color={theme.text} />
                </View>
                <Text style={styles.uploadTitle}>Choisir depuis votre appareil</Text>
                <Text style={styles.uploadSubtitle}>Images et vidéos · 50 Mo maximum</Text>
              </Pressable>
            )}
          </View>

          {kind === "Build" ? (
            <View style={styles.buildFields}>
              <TextInput
                accessibilityLabel="Héros"
                value={hero}
                onChangeText={setHero}
                placeholder="Héros / personnage"
                placeholderTextColor={theme.muted}
                style={styles.input}
                maxLength={60}
              />
              <TextInput
                accessibilityLabel="Éléments du build"
                value={buildItems}
                onChangeText={setBuildItems}
                placeholder="Équipement, compétences, stratégie..."
                placeholderTextColor={theme.muted}
                style={styles.input}
                maxLength={180}
              />
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Légende</Text>
              <Text style={styles.counter}>{caption.length} / 280</Text>
            </View>
            <TextInput
              accessibilityLabel="Légende"
              value={caption}
              onChangeText={setCaption}
              placeholder="Que souhaitez-vous partager ?"
              placeholderTextColor={theme.muted}
              style={[styles.input, styles.captionInput]}
              multiline
              maxLength={280}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Localisation <Text style={styles.optional}>· facultatif</Text></Text>
            <View style={styles.locationInput}>
              <Ionicons name="location-outline" size={17} color={theme.muted} />
              <TextInput
                accessibilityLabel="Localisation"
                value={location}
                onChangeText={setLocation}
                placeholder="Ajouter un lieu"
                placeholderTextColor={theme.muted}
                style={styles.locationTextInput}
                maxLength={80}
              />
            </View>
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Autoriser les commentaires"
            accessibilityState={{ checked: commentsEnabled }}
            onPress={() => setCommentsEnabled((enabled) => !enabled)}
            style={styles.commentsToggle}
          >
            <Ionicons
              name={commentsEnabled ? "checkbox" : "square-outline"}
              size={19}
              color={commentsEnabled ? "#b99aff" : theme.muted}
            />
            <Text style={styles.commentsText}>Autoriser les commentaires</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isPublishing }}
            disabled={isPublishing}
            onPress={() => void publish()}
            style={({ pressed }) => [styles.publishButton, pressed && styles.pressed, isPublishing && styles.disabled]}
          >
            <Text style={styles.publishButtonText}>{isPublishing ? "Téléversement…" : "Partager"}</Text>
            <Ionicons name="arrow-forward" size={17} color={theme.white} />
          </Pressable>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  editor: { gap: 20 },
  formCard: { gap: 20, borderWidth: 1, borderColor: "#292e35", borderRadius: 16, backgroundColor: "#12151a", padding: 18 },
  fieldGroup: { gap: 9 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { color: "#e5e7eb", fontSize: 12, fontWeight: "600" },
  optional: { color: theme.muted, fontWeight: "400" },
  counter: { color: theme.muted, fontSize: 10 },
  uploadZone: { minHeight: 150, alignItems: "center", justifyContent: "center", gap: 9, borderWidth: 1, borderStyle: "dashed", borderColor: "#454c56", borderRadius: 12, backgroundColor: "#0d1014", padding: 18 },
  uploadIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 21, backgroundColor: "#20242b" },
  uploadTitle: { color: theme.text, fontSize: 12, fontWeight: "700" },
  uploadSubtitle: { color: theme.muted, fontSize: 10 },
  mediaFrame: { position: "relative", alignItems: "center", overflow: "hidden", borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: "#08090b" },
  preview: { width: "100%", aspectRatio: 1.15, borderRadius: 11, backgroundColor: "#090c0e" },
  videoPreview: { aspectRatio: 9 / 16, maxHeight: 360 },
  removeMedia: { position: "absolute", top: 10, right: 10, width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: "#000b" },
  replaceMedia: { position: "absolute", right: 10, bottom: 10, minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 9, backgroundColor: "#000b", paddingHorizontal: 10 },
  replaceMediaText: { color: theme.white, fontSize: 10, fontWeight: "600" },
  buildFields: { gap: 10 },
  input: { minHeight: 44, borderWidth: 1, borderColor: "#2b3038", borderRadius: 10, backgroundColor: "#0d1014", color: theme.text, paddingHorizontal: 12, fontSize: 12 },
  captionInput: { minHeight: 112, paddingTop: 12 },
  locationInput: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: "#2b3038", borderRadius: 10, backgroundColor: "#0d1014", paddingHorizontal: 12 },
  locationTextInput: { flex: 1, color: theme.text, fontSize: 12 },
  commentsToggle: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 10 },
  commentsText: { color: "#e5e7eb", fontSize: 11, fontWeight: "500" },
  publishButton: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 11, backgroundColor: "#7452d6" },
  publishButtonText: { color: theme.white, fontSize: 12, fontWeight: "700" },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.55 },
});
