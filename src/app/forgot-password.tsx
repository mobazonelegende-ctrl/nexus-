import { useState } from "react";
import { Link, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNexus } from "../context/NexusContext";
import { theme } from "../constants/theme";

export default function ForgotPasswordScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { apiConfigured, requestPasswordReset } = useNexus();
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Le service de compte n’est pas configuré. Réessayez plus tard.");
      return;
    }
    setBusy(true);
    try {
      setNotice(await requestPasswordReset(email.trim()));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "La demande de récupération a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.brand}>NEXUS</Text>
        <Text style={styles.title}>Mot de passe oublié</Text>
        <Text style={styles.copy}>Saisissez l’e-mail associé à votre compte. Si un compte existe, un lien de récupération sera envoyé.</Text>
        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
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
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={styles.primary}>
          <Text style={styles.primaryText}>{busy ? "Envoi…" : "Envoyer le lien"}</Text>
        </Pressable>
        <Link href={{ pathname: "/login", params: returnTo ? { returnTo } : {} }} asChild>
          <Pressable accessibilityRole="link" style={styles.back}><Text style={styles.backText}>Retour à la connexion</Text></Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: theme.background },
  card: { width: "100%", maxWidth: 480, gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 18, backgroundColor: theme.surface, padding: 24 },
  brand: { color: "#b99aff", fontSize: 13, fontWeight: "900", letterSpacing: 2 },
  title: { color: theme.text, fontSize: 26, fontWeight: "800" },
  copy: { color: theme.muted, fontSize: 13, lineHeight: 20 },
  notice: { color: "#ff9ba7", fontSize: 12, lineHeight: 18 },
  input: { minHeight: 46, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 12, fontSize: 14 },
  primary: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#8f5cff" },
  primaryText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  back: { alignItems: "center", padding: 6 },
  backText: { color: "#c4a8ff", fontSize: 13, fontWeight: "700" },
});
