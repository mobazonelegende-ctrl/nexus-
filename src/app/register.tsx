import { useLocalSearchParams } from "expo-router";
import AuthScreen from "../components/AuthScreen";

export default function RegisterScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  return <AuthScreen mode="register" returnTo={returnTo} />;
}
