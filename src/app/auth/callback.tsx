import { useEffect, useRef, useState } from "react";
import { Link, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNexus } from "../../context/NexusContext";
import { getSession, removeSession } from "../../lib/sessionStorage";
import { theme } from "../../constants/theme";

const GOOGLE_VERIFIER_KEY = "nexus-google-pkce-v1";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { code, error, return_to: returnTo } = useLocalSearchParams<{
    code?: string;
    error?: string;
    return_to?: string;
  }>();
  const { loginWithGoogleCode } = useNexus();
  const started = useRef(false);
  const [notice, setNotice] = useState("");
  const safeReturnTo = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
    ? returnTo
    : "/";

  useEffect(() => {
    if (started.current) return;
    if (error) {
      started.current = true;
      const callbackNotice = error === "cancelled"
        ? "La connexion Google a été annulée."
        : "La connexion Google a échoué. Réessayez.";
      removeSession(GOOGLE_VERIFIER_KEY)
        .then(() => setNotice(callbackNotice))
        .catch((cause: unknown) => setNotice(
          `${callbackNotice} ${cause instanceof Error ? cause.message : "La clé locale n’a pas pu être effacée."}`,
        ));
      return;
    }
    if (!code) {
      started.current = true;
      setNotice("Le retour Google ne contient pas de code de connexion.");
      return;
    }
    started.current = true;
    getSession(GOOGLE_VERIFIER_KEY)
      .then(async (verifier) => {
        if (!verifier) throw new Error("La session de vérification Google a expiré. Recommencez la connexion.");
        await loginWithGoogleCode(code, verifier);
        await removeSession(GOOGLE_VERIFIER_KEY);
      })
      .then(() => router.replace(safeReturnTo as Href))
      .catch((cause: unknown) => {
        const message = cause instanceof Error ? cause.message : "Impossible de finaliser la connexion Google.";
        removeSession(GOOGLE_VERIFIER_KEY)
          .then(() => setNotice(message))
          .catch((storageCause: unknown) => setNotice(
            `${message} ${storageCause instanceof Error ? storageCause.message : "La clé locale n’a pas pu être effacée."}`,
          ));
      });
  }, [code, error, loginWithGoogleCode, router, safeReturnTo]);

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.brand}>NEXUS</Text>
        <Text style={styles.title}>{notice ? "Connexion non terminée" : "Connexion Google"}</Text>
        <Text accessibilityRole={notice ? "alert" : undefined} style={notice ? styles.error : styles.copy}>
          {notice || "Vérification de votre compte en cours…"}
        </Text>
        {notice ? (
          <Link href={{ pathname: "/login", params: { returnTo: safeReturnTo } }} asChild>
            <Pressable accessibilityRole="link" style={styles.button}>
              <Text style={styles.buttonText}>Retour à la connexion</Text>
            </Pressable>
          </Link>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: theme.background },
  card: { width: "100%", maxWidth: 480, gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 18, backgroundColor: theme.surface, padding: 24 },
  brand: { color: "#b99aff", fontSize: 13, fontWeight: "900", letterSpacing: 2 },
  title: { color: theme.text, fontSize: 25, fontWeight: "800" },
  copy: { color: theme.muted, fontSize: 13, lineHeight: 20 },
  error: { color: "#ff9ba7", fontSize: 13, lineHeight: 20 },
  button: { minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#8f5cff" },
  buttonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
