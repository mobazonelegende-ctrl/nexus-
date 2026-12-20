import { useEffect, useState } from "react";
import { usePathname, useRouter } from "expo-router";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useNexus } from "../context/NexusContext";
import { theme } from "../constants/theme";

export default function AccountSettings({
  initiallyOpen = false,
  onDismiss,
}: {
  initiallyOpen?: boolean;
  onDismiss?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { account, logout } = useNexus();
  const [open, setOpen] = useState(initiallyOpen);

  useEffect(() => {
    if (initiallyOpen) setOpen(true);
  }, [initiallyOpen]);

  function close() {
    setOpen(false);
    onDismiss?.();
  }

  function goToAuth(path: "/login" | "/register") {
    close();
    router.push({ pathname: path, params: { returnTo: pathname } });
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Compte NEXUS</Text>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.accountButton}>
        <Text style={styles.accountButtonText}>
          {account ? `Connecté · @${account.username} · Gérer le compte` : "Créer un compte / Se connecter"}
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.heading}>
              <Text style={styles.title}>{account ? `@${account.username}` : "Compte NEXUS"}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={close}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            {account ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  close();
                  void logout();
                }}
                style={styles.action}
              >
                <Text style={styles.actionText}>Se déconnecter</Text>
              </Pressable>
            ) : (
              <>
                <Pressable accessibilityRole="button" onPress={() => goToAuth("/login")} style={styles.action}>
                  <Text style={styles.actionText}>Se connecter</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => goToAuth("/register")} style={styles.actionSecondary}>
                  <Text style={styles.actionText}>Créer un compte</Text>
                </Pressable>
                <Text style={styles.hint}>La connexion Google et la récupération du mot de passe sont disponibles depuis ces écrans.</Text>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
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
  action: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: "#8f5cff" },
  actionSecondary: { minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border, borderRadius: 8 },
  actionText: { color: theme.text, fontSize: 13, fontWeight: "700" },
  hint: { color: theme.muted, fontSize: 10, lineHeight: 15, textAlign: "center" },
});
