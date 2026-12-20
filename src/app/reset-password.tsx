import { useState } from "react";
import { Link, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNexus } from "../context/NexusContext";
import { theme } from "../constants/theme";

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { apiConfigured, resetPassword } = useNexus();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Le service de compte n’est pas configuré. Réessayez plus tard.");
      return;
    }
    if (!token) {
      setNotice("Le lien de récupération est incomplet.");
      return;
    }
    if (password.length < 12) {
      setNotice("Choisissez un mot de passe d’au moins 12 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setNotice("Les mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token, password);
      setComplete(true);
      setPassword("");
      setConfirmPassword("");
      setNotice("Votre mot de passe a été modifié. Vous pouvez vous connecter.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "La réinitialisation a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.brand}>NEXUS</Text>
        <Text style={styles.title}>Nouveau mot de passe</Text>
        {notice ? <Text accessibilityRole="alert" style={complete ? styles.success : styles.notice}>{notice}</Text> : null}
        {!complete ? (
          <>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="12 caractères minimum"
              placeholderTextColor={theme.muted}
              secureTextEntry
              autoComplete="new-password"
              maxLength={128}
              style={styles.input}
            />
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirmer le mot de passe"
              placeholderTextColor={theme.muted}
              secureTextEntry
              autoComplete="new-password"
              maxLength={128}
              style={styles.input}
            />
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={styles.primary}>
              <Text style={styles.primaryText}>{busy ? "Enregistrement…" : "Changer le mot de passe"}</Text>
            </Pressable>
          </>
        ) : null}
        <Link href="/login" asChild>
          <Pressable accessibilityRole="link" style={styles.back}><Text style={styles.backText}>Aller à la connexion</Text></Pressable>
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
  notice: { color: "#ff9ba7", fontSize: 12, lineHeight: 18 },
  success: { color: "#69d5a5", fontSize: 12, lineHeight: 18 },
  input: { minHeight: 46, borderWidth: 1, borderColor: theme.border, borderRadius: 9, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 12, fontSize: 14 },
  primary: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#8f5cff" },
  primaryText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  back: { alignItems: "center", padding: 6 },
  backText: { color: "#c4a8ff", fontSize: 13, fontWeight: "700" },
});
