import { useEffect, useMemo, useState } from "react";
import { Link, useRouter, type Href } from "expo-router";
import * as ExpoLinking from "expo-linking";
import * as Crypto from "expo-crypto";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { FilterChips } from "./NexusUI";
import { RANKS, ROLES, useNexus, type Rank, type Role } from "../context/NexusContext";
import { getApiUrl, apiRequest } from "../lib/api";
import { removeSession, setSession } from "../lib/sessionStorage";
import { theme } from "../constants/theme";

type AuthMode = "login" | "register";

export default function AuthScreen({
  mode,
  returnTo,
}: {
  mode: AuthMode;
  returnTo?: string;
}) {
  const router = useRouter();
  const {
    apiConfigured,
    login,
    register,
  } = useNexus();
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rank, setRank] = useState<Rank>("Mythique");
  const [role, setRole] = useState<Role>("Jungle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const targetPath = useMemo(() => (
    returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/"
  ), [returnTo]);

  useEffect(() => {
    if (!apiConfigured) return;
    let active = true;
    apiRequest<{ googleEnabled: boolean }>("/api/auth/config")
      .then(({ googleEnabled: enabled }) => {
        if (active) setGoogleEnabled(enabled);
      })
      .catch(() => {
        if (active) setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [apiConfigured]);

  async function submit() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Le service de compte n’est pas configuré. Réessayez plus tard.");
      return;
    }
    if (!password) {
      setNotice("Saisissez votre mot de passe.");
      return;
    }
    if (mode === "register" && password.length < 12) {
      setNotice("Choisissez un mot de passe d’au moins 12 caractères.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        if (!identifier.trim()) {
          setNotice("Saisissez votre e-mail ou votre identifiant.");
          return;
        }
        await login(identifier.trim(), password);
      } else {
        if (!email.trim() || !username.trim()) {
          setNotice("Saisissez votre e-mail et votre identifiant.");
          return;
        }
        await register(email.trim(), username.trim(), password, rank, role);
      }
      router.replace(targetPath as Href);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Le service de compte n’est pas configuré. Réessayez plus tard.");
      return;
    }
    if (googleEnabled === null) {
      setNotice("Vérification de la disponibilité de Google… Réessayez dans un instant.");
      return;
    }
    if (!googleEnabled) {
      setNotice("La connexion Google n’est pas encore configurée côté serveur.");
      return;
    }
    setBusy(true);
    try {
      const verifier = [...await Crypto.getRandomBytesAsync(32)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
        { encoding: Crypto.CryptoEncoding.BASE64 },
      );
      const challenge = digest.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
      const redirectUri = Platform.OS === "web"
        ? `${window.location.origin}/auth/callback`
        : ExpoLinking.createURL("auth/callback");
      await setSession("nexus-google-pkce-v1", verifier);
      const startUrl = new URL(getApiUrl("/api/auth/google/start"));
      startUrl.searchParams.set("redirect_uri", redirectUri);
      startUrl.searchParams.set("code_challenge", challenge);
      startUrl.searchParams.set("return_to", targetPath);
      if (Platform.OS === "web") {
        window.location.assign(startUrl.toString());
      } else {
        await ExpoLinking.openURL(startUrl.toString());
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Connexion Google impossible.");
      setBusy(false);
    }
  }

  const title = mode === "login" ? "Connexion" : "Créer un compte";
  const switchPath = mode === "login" ? "/register" : "/login";
  const switchLabel = mode === "login" ? "Créer un compte" : "J’ai déjà un compte";

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.brand}>NEXUS</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>
          {mode === "login"
            ? "Retrouvez votre communauté et vos conversations."
            : "Rejoignez la communauté NEXUS."}
        </Text>

        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
        {mode === "register" ? (
          <>
            <Text style={styles.label}>Adresse e-mail</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="vous@exemple.com"
              placeholderTextColor={theme.muted}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={254}
              style={styles.input}
            />
            <Text style={styles.label}>Identifiant</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="ex. mira.jungle"
              placeholderTextColor={theme.muted}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
              style={styles.input}
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>E-mail ou identifiant</Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="vous@exemple.com"
              placeholderTextColor={theme.muted}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={254}
              style={styles.input}
            />
          </>
        )}

        <Text style={styles.label}>Mot de passe {mode === "register" ? "(12 caractères minimum)" : ""}</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Votre mot de passe"
          placeholderTextColor={theme.muted}
          secureTextEntry
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          autoCapitalize="none"
          maxLength={128}
          style={styles.input}
          onSubmitEditing={() => void submit()}
        />

        {mode === "register" ? (
          <>
            <Text style={styles.label}>Rang</Text>
            <FilterChips options={RANKS} selected={rank} onSelect={(value) => setRank(value as Rank)} />
            <Text style={styles.label}>Rôle</Text>
            <FilterChips options={ROLES} selected={role} onSelect={(value) => setRole(value as Role)} />
          </>
        ) : (
          <Link href={{ pathname: "/forgot-password", params: { returnTo: targetPath } }} asChild>
            <Pressable accessibilityRole="link" style={styles.forgot}>
              <Text style={styles.linkText}>Mot de passe oublié ?</Text>
            </Pressable>
          </Link>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void submit()}
          style={[styles.primaryButton, busy && styles.disabled]}
        >
          <Text style={styles.primaryText}>{busy ? "Veuillez patienter…" : title}</Text>
        </Pressable>

        <View style={styles.separator}><View style={styles.rule} /><Text style={styles.or}>OU</Text><View style={styles.rule} /></View>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void continueWithGoogle()}
          style={[styles.googleButton, busy && styles.disabled]}
        >
          <Text style={styles.googleText}>Continuer avec Google</Text>
        </Pressable>

        <Link href={{ pathname: switchPath, params: { returnTo: targetPath } }} asChild>
          <Pressable accessibilityRole="link" style={styles.switch}>
            <Text style={styles.switchText}>{switchLabel}</Text>
          </Pressable>
        </Link>
        <Text style={styles.securityNote}>Votre mot de passe est haché côté serveur et n’est jamais partagé.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: theme.background },
  card: { width: "100%", maxWidth: 480, gap: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 18, backgroundColor: theme.surface, padding: 24 },
  brand: { color: "#b99aff", fontSize: 13, fontWeight: "900", letterSpacing: 2 },
  title: { color: theme.text, fontSize: 28, fontWeight: "800" },
  subtitle: { color: theme.muted, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  notice: { color: "#ff9ba7", fontSize: 12, lineHeight: 18 },
  label: { color: "#c5c8c8", fontSize: 11, fontWeight: "700" },
  input: { minHeight: 46, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 12, fontSize: 14 },
  forgot: { alignSelf: "flex-end", paddingVertical: 3 },
  linkText: { color: "#c4a8ff", fontSize: 12, fontWeight: "600" },
  primaryButton: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#8f5cff", marginTop: 4 },
  primaryText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.6 },
  separator: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 2 },
  rule: { flex: 1, height: 1, backgroundColor: theme.border },
  or: { color: theme.muted, fontSize: 10, fontWeight: "700" },
  googleButton: { minHeight: 46, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.background },
  googleText: { color: theme.text, fontSize: 13, fontWeight: "700" },
  switch: { alignItems: "center", paddingVertical: 5 },
  switchText: { color: "#c4a8ff", fontSize: 13, fontWeight: "700" },
  securityNote: { color: theme.muted, fontSize: 10, textAlign: "center", lineHeight: 15 },
});
