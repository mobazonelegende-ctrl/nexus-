import { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  FilterChips,
} from "./NexusUI";
import { RANKS, ROLES, useNexus, type Rank, type Role } from "../context/NexusContext";
import { theme } from "../constants/theme";

export default function AccountSettings({
  initiallyOpen = false,
  onDismiss,
}: {
  initiallyOpen?: boolean;
  onDismiss?: () => void;
}) {
  const { account, logout } = useNexus();
  const [accountSheetOpen, setAccountSheetOpen] = useState(initiallyOpen);

  function closeAccountSheet() {
    setAccountSheetOpen(false);
    onDismiss?.();
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Compte NEXUS</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (account) {
            Alert.alert("Compte NEXUS", `Connecté en tant que ${account.username}.`, [
              { text: "Annuler", style: "cancel" },
              { text: "Se déconnecter", style: "destructive", onPress: () => { void logout(); } },
            ]);
          } else {
            setAccountSheetOpen(true);
          }
        }}
        style={styles.accountButton}
      >
        <Text style={styles.accountButtonText}>
          {account ? `Connecté · @${account.username} · Se déconnecter` : "Créer un compte / Se connecter"}
        </Text>
      </Pressable>
      <AccountSheet visible={accountSheetOpen} onClose={closeAccountSheet} />
    </View>
  );
}

function AccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { apiConfigured, login, register } = useNexus();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rank, setRank] = useState<Rank>("Mythique");
  const [role, setRole] = useState<Role>("Jungle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit() {
    setNotice("");
    if (!apiConfigured) {
      setNotice("Configurez EXPO_PUBLIC_API_URL avant de vous connecter.");
      return;
    }
    if (!username.trim() || !password) {
      setNotice("Saisissez votre nom de joueur et votre mot de passe.");
      return;
    }
    if (mode === "register" && password.length < 12) {
      setNotice("Choisissez un mot de passe d’au moins 12 caractères.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") await login(username.trim(), password);
      else await register(username.trim(), password, rank, role);
      setPassword("");
      onClose();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.heading}>
            <Text style={styles.title}>Compte NEXUS</Text>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          {notice ? <Text style={styles.error}>{notice}</Text> : null}
          <View style={styles.modeSwitch}>
            <ModeButton selected={mode === "login"} label="Connexion" onPress={() => setMode("login")} />
            <ModeButton selected={mode === "register"} label="Créer un compte" onPress={() => setMode("register")} />
          </View>
          <Text style={styles.label}>Nom de joueur</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="ex. zevra_jewellery_"
            placeholderTextColor={theme.muted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={30}
            style={styles.input}
          />
          <Text style={styles.label}>Mot de passe {mode === "register" ? "(12 caractères minimum)" : ""}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Votre mot de passe"
            placeholderTextColor={theme.muted}
            secureTextEntry
            autoCapitalize="none"
            maxLength={72}
            style={styles.input}
          />
          {mode === "register" ? (
            <>
              <Text style={styles.label}>Rang</Text>
              <FilterChips options={RANKS} selected={rank} onSelect={(value) => setRank(value as Rank)} />
              <Text style={styles.label}>Rôle</Text>
              <FilterChips options={ROLES} selected={role} onSelect={(value) => setRole(value as Role)} />
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={submit}
            style={[styles.submitButton, busy && styles.busyButton]}
          >
            <Text style={styles.submitButtonText}>
              {busy ? "Connexion…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
            </Text>
          </Pressable>
          <Text style={styles.hint}>Le mot de passe est haché sur le serveur et reste privé.</Text>
        </View>
      </View>
    </Modal>
  );
}

function ModeButton({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.modeButton, selected && styles.modeButtonSelected]}
    >
      <Text style={[styles.modeText, selected && styles.modeTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 28 },
  sectionTitle: { color: theme.text, fontSize: 14, fontWeight: "700" },
  accountButton: { minHeight: 42, justifyContent: "center", borderRadius: 8, backgroundColor: theme.surfaceRaised, paddingHorizontal: 12 },
  accountButtonText: { color: theme.text, fontSize: 11, fontWeight: "600" },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "#000b" },
  sheet: { gap: 12, borderWidth: 1, borderColor: theme.border, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: "#151a1d", padding: 18, paddingBottom: 28 },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { color: theme.text, fontSize: 16, fontWeight: "700" },
  closeText: { color: theme.text, fontSize: 25, paddingHorizontal: 5 },
  error: { color: "#ff9ba7", fontSize: 10, lineHeight: 15 },
  modeSwitch: { flexDirection: "row", gap: 8 },
  modeButton: { flex: 1, minHeight: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 7 },
  modeButtonSelected: { backgroundColor: theme.surfaceRaised },
  modeText: { color: theme.muted, fontSize: 9, fontWeight: "600" },
  modeTextSelected: { color: theme.text },
  label: { color: "#c5c8c8", fontSize: 9, fontWeight: "700" },
  input: { minHeight: 40, borderWidth: 1, borderColor: theme.border, borderRadius: 7, backgroundColor: theme.background, color: theme.text, paddingHorizontal: 10, fontSize: 10 },
  submitButton: { minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: theme.text },
  busyButton: { opacity: 0.6 },
  submitButtonText: { color: theme.background, fontSize: 10, fontWeight: "700" },
  hint: { color: theme.muted, fontSize: 8, lineHeight: 13 },
});
