import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import type { ReactNode } from "react";
import { Avatar } from "../components/NexusUI";
import AccountSettings from "../components/AccountSettings";
import { GENDER_OPTIONS, getWebsiteUrl, usePersonalProfile } from "../context/PersonalProfileContext";
import type { PersonalProfile } from "../context/PersonalProfileContext";
import { useNexus } from "../context/NexusContext";
import { uploadMedia } from "../lib/mediaUpload";
import { apiRequest } from "../lib/api";
import { theme } from "../constants/theme";

const MAX_BIO_LENGTH = 150;

export default function SettingsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const horizontalFields = desktop;
  const { profile, updateProfile, loaded, storageError } = usePersonalProfile();
  const { sessionToken } = useNexus();
  const [draft, setDraft] = useState(profile);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (loaded) setDraft(profile);
  }, [loaded, profile]);

  async function changePhoto() {
    setNotice("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice("Autorisez l’accès à votre galerie pour choisir une photo.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;

      setBusy(true);
      const asset = result.assets[0];
      let photoUri: string;
      if (sessionToken) {
        photoUri = await uploadMedia(asset.uri, "image", sessionToken);
      } else {
        if (!asset.base64) throw new Error("Impossible de préparer une photo persistante.");
        if (asset.base64.length > 4_000_000) {
          throw new Error("La photo reste trop volumineuse. Choisissez une image plus petite ou connectez-vous pour l’enregistrer dans le cloud.");
        }
        photoUri = `data:image/jpeg;base64,${asset.base64}`;
      }
      setDraft((current) => ({ ...current, photoUri }));
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible de modifier la photo : ${error.message}` : "Impossible de modifier la photo.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    setNotice("");
    const username = draft.username.trim();
    if (!/^[a-zA-Z0-9_.]{2,30}$/.test(username)) {
      setNotice("L’identifiant doit contenir 2 à 30 lettres, chiffres, points ou tirets bas.");
      return;
    }
    if (!draft.displayName.trim()) {
      setNotice("Saisissez un nom à afficher.");
      return;
    }
    if (draft.bio.length > MAX_BIO_LENGTH) {
      setNotice(`La bio ne peut pas dépasser ${MAX_BIO_LENGTH} caractères.`);
      return;
    }
    for (const website of [draft.website, draft.website2, draft.website3]) {
      if (website.trim() && !getWebsiteUrl(website)) {
        setNotice("Chaque lien doit être une adresse Web HTTPS valide.");
        return;
      }
    }
    setBusy(true);
    try {
      if (sessionToken && draft.photoUri !== profile.photoUri) {
        await apiRequest("/api/me/avatar", sessionToken, {
          method: "PUT",
          body: JSON.stringify({ avatarUrl: draft.photoUri }),
        });
      }
      updateProfile({
        ...draft,
        username,
        displayName: draft.displayName.trim(),
        website: draft.website.trim(),
        website2: draft.website2.trim(),
        website3: draft.website3.trim(),
      });
    } catch (error) {
      setNotice(error instanceof Error ? `Impossible d’enregistrer la photo : ${error.message}` : "Impossible d’enregistrer la photo.");
      return;
    } finally {
      setBusy(false);
    }
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.scrollContent, desktop && styles.scrollContentDesktop]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.layout, desktop && styles.layoutDesktop]}>
        {desktop ? (
          <View style={styles.sidebar}>
            <View style={styles.sidebarTop}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retour au profil"
                onPress={goBack}
                style={styles.sidebarBack}
              >
                <Ionicons name="arrow-back" size={18} color={theme.text} />
              </Pressable>
              <Text style={styles.sidebarTitle}>Paramètres</Text>
            </View>
            <View style={styles.sidebarSection}>
              <Text style={styles.sidebarLabel}>Utilisation personnelle de NEXUS</Text>
              <View style={styles.sidebarItem}>
                <Text style={styles.sidebarItemText}>Modifier le profil</Text>
              </View>
            </View>
          </View>
        ) : null}

        <View style={[styles.main, desktop && styles.mainDesktop]}>
          <View style={styles.contentColumn}>
            <View style={[styles.pageHeader, desktop && styles.pageHeaderDesktop]}>
              {!desktop ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retour au profil"
                  onPress={goBack}
                  hitSlop={10}
                  style={styles.backButton}
                >
                  <Ionicons name="arrow-back" size={22} color={theme.text} />
                </Pressable>
              ) : null}
              <View style={styles.headingText}>
                <Text style={[styles.pageTitle, desktop && styles.pageTitleDesktop]}>Modifier le profil</Text>
                {!desktop ? <Text style={styles.pageSubtitle}>Utilisation personnelle de NEXUS</Text> : null}
              </View>
            </View>

            <View style={styles.form}>
              <View style={styles.card}>
                <View style={styles.photoCardRow}>
                  <Avatar uri={draft.photoUri} size={64} />
                  <View style={styles.identity}>
                    <Text numberOfLines={1} style={styles.identityHandle}>@{draft.username || "identifiant"}</Text>
                    <Text numberOfLines={1} style={styles.identityName}>{draft.displayName || "Nom affiché"}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy || !loaded}
                    onPress={changePhoto}
                    style={[styles.photoButton, (busy || !loaded) && styles.disabled]}
                  >
                    <Text numberOfLines={1} style={styles.photoButtonText}>
                      {busy ? "Chargement…" : "Modifier la photo"}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.stack}>
                  <Field label="Identifiant" horizontal={horizontalFields}>
                    <TextInput
                      value={draft.username}
                      onChangeText={(username) => setDraft((current) => ({ ...current, username }))}
                      placeholder="zevra_jewellery_"
                      placeholderTextColor={theme.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={30}
                      style={styles.input}
                    />
                  </Field>
                  <Field label="Nom" horizontal={horizontalFields}>
                    <TextInput
                      value={draft.displayName}
                      onChangeText={(displayName) => setDraft((current) => ({ ...current, displayName }))}
                      placeholder="Zevra"
                      placeholderTextColor={theme.muted}
                      maxLength={50}
                      style={styles.input}
                    />
                  </Field>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.stack}>
                  <Field label="Site Web" horizontal={horizontalFields}>
                    <TextInput
                      value={draft.website}
                      onChangeText={(website) => setDraft((current) => ({ ...current, website }))}
                      placeholder="https://exemple.com"
                      placeholderTextColor={theme.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      maxLength={250}
                      style={styles.input}
                    />
                  </Field>
                  <Field label="Lien supplémentaire 1" horizontal={horizontalFields}>
                    <TextInput
                      value={draft.website2}
                      onChangeText={(website2) => setDraft((current) => ({ ...current, website2 }))}
                      placeholder="https://exemple.com"
                      placeholderTextColor={theme.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      maxLength={250}
                      style={styles.input}
                    />
                  </Field>
                  <Field label="Lien supplémentaire 2" horizontal={horizontalFields}>
                    <TextInput
                      value={draft.website3}
                      onChangeText={(website3) => setDraft((current) => ({ ...current, website3 }))}
                      placeholder="https://exemple.com"
                      placeholderTextColor={theme.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      maxLength={250}
                      style={styles.input}
                    />
                  </Field>
                  <Field
                    label="Bio"
                    accessory={<Text style={styles.counter}>{draft.bio.length} / {MAX_BIO_LENGTH}</Text>}
                  >
                    <TextInput
                      value={draft.bio}
                      onChangeText={(bio) => setDraft((current) => ({ ...current, bio }))}
                      placeholder="Ajoutez une courte bio"
                      placeholderTextColor={theme.muted}
                      multiline
                      maxLength={MAX_BIO_LENGTH}
                      textAlignVertical="top"
                      style={[styles.input, styles.bioInput]}
                    />
                  </Field>
                </View>
              </View>

              <View style={styles.card}>
                <Field label="Genre">
                  <View style={styles.genderOptions}>
                    {GENDER_OPTIONS.map((gender) => {
                      const selected = draft.gender === gender;
                      return (
                        <Pressable
                          key={gender}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          onPress={() => setDraft((current) => ({ ...current, gender }))}
                          style={[styles.genderOption, selected && styles.genderOptionSelected]}
                        >
                          <Text style={[styles.genderText, selected && styles.genderTextSelected]}>{gender}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Field>
              </View>

              {notice ? <Text style={styles.notice}>{notice}</Text> : null}
              {storageError ? <Text style={styles.notice}>{storageError}</Text> : null}
              <View style={styles.footerActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || !loaded}
                  onPress={() => void saveProfile()}
                  style={[styles.saveButton, (busy || !loaded) && styles.disabled]}
                >
                  <Text style={styles.saveButtonText}>{loaded ? "Enregistrer" : "Chargement…"}</Text>
                </Pressable>
              </View>
            </View>

            <AccountSettings />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function Field({
  label,
  accessory,
  horizontal = false,
  children,
}: {
  label: string;
  accessory?: ReactNode;
  horizontal?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.field, horizontal && styles.horizontalField]}>
      <View style={[styles.fieldHeader, horizontal && styles.horizontalFieldHeader]}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {accessory}
      </View>
      <View style={horizontal && styles.horizontalControl}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.background },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 28 },
  scrollContentDesktop: { paddingHorizontal: 0, paddingVertical: 0 },
  layout: { width: "100%", alignSelf: "stretch", gap: 24 },
  layoutDesktop: { flex: 1, width: "100%", maxWidth: undefined, alignSelf: "stretch", flexDirection: "row", alignItems: "stretch" },
  sidebar: { width: 280, minHeight: "100%", borderRightWidth: 1, borderRightColor: "#1f242c", backgroundColor: "#0c0e12", paddingHorizontal: 18, paddingTop: 24 },
  sidebarTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 24 },
  sidebarBack: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#2a303a", borderRadius: 8, backgroundColor: "#181c22" },
  sidebarTitle: { color: theme.text, fontSize: 20, fontWeight: "700" },
  sidebarSection: { gap: 8 },
  sidebarLabel: { color: "#9ca3af", fontSize: 12, paddingHorizontal: 8 },
  sidebarItem: { minHeight: 42, justifyContent: "center", borderRadius: 12, backgroundColor: "#1c2129", paddingHorizontal: 14 },
  sidebarItemText: { color: theme.white, fontSize: 12, fontWeight: "600" },
  main: { width: "100%" },
  mainDesktop: { flex: 1, alignSelf: "stretch", paddingHorizontal: 32, paddingVertical: 28 },
  contentColumn: { width: "100%", alignSelf: "stretch", gap: 22 },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 2 },
  pageHeaderDesktop: { justifyContent: "center", minHeight: 52 },
  backButton: { width: 30, height: 36, alignItems: "center", justifyContent: "center" },
  headingText: { flex: 1, gap: 3 },
  pageTitle: { color: theme.text, fontSize: 20, fontWeight: "700" },
  pageTitleDesktop: { textAlign: "center" },
  pageSubtitle: { color: theme.muted, fontSize: 12 },
  form: { gap: 14 },
  card: { borderWidth: 1, borderColor: "#262a30", borderRadius: 16, backgroundColor: "#14161a", padding: 16 },
  photoCardRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  identity: { flex: 1, minWidth: 0, gap: 5 },
  identityHandle: { color: theme.text, fontSize: 15, fontWeight: "700" },
  identityName: { color: theme.muted, fontSize: 12 },
  photoButton: { minHeight: 38, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#2563eb", paddingHorizontal: 11 },
  photoButtonText: { color: theme.white, fontSize: 10, fontWeight: "700" },
  stack: { gap: 16 },
  field: { gap: 7 },
  horizontalField: { flexDirection: "row", alignItems: "center", gap: 16 },
  fieldHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 1 },
  horizontalFieldHeader: { width: 160, flexShrink: 0, marginBottom: 0 },
  horizontalControl: { flex: 1, minWidth: 0 },
  fieldLabel: { color: "#9ca3af", fontSize: 12, fontWeight: "500" },
  input: { width: "100%", minHeight: 44, borderWidth: 1, borderColor: "#262a30", borderRadius: 10, backgroundColor: "#0d0f12", color: "#f5f5f5", paddingHorizontal: 12, fontSize: 13 },
  bioInput: { minHeight: 86, paddingTop: 10 },
  counter: { color: "#9ca3af", fontSize: 11 },
  genderOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
  genderOption: { minHeight: 36, justifyContent: "center", borderWidth: 1, borderColor: "#262a30", borderRadius: 999, backgroundColor: "#0d0f12", paddingHorizontal: 13 },
  genderOptionSelected: { borderColor: "#2563eb", backgroundColor: "#2563eb" },
  genderText: { color: "#d1d5db", fontSize: 12 },
  genderTextSelected: { color: theme.white, fontWeight: "600" },
  notice: { color: "#ff9ba7", fontSize: 10, lineHeight: 15 },
  footerActions: { flexDirection: "row", justifyContent: "flex-end", marginTop: 4 },
  saveButton: { minWidth: 145, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#2563eb", paddingHorizontal: 16 },
  saveButtonText: { color: theme.white, fontSize: 12, fontWeight: "700" },
  disabled: { opacity: 0.6 },
});
