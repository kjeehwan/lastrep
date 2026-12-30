import { Redirect, useLocalSearchParams } from "expo-router";

export default function WelcomeRoute() {
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  return <Redirect href={{ pathname: "/(tabs)/home", params: { introduction: replay === "1" ? "replay" : "first" } }} />;
}
