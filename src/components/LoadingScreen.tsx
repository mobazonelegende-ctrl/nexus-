import { Image, StyleSheet, View } from "react-native";
import { theme } from "../constants/theme";

export function LoadingScreen() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/nexus-logo.png")}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="NEXUS"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.background,
  },
  logo: {
    width: 240,
    height: 225,
  },
});
