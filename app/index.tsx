import { View } from "react-native";
import { colors } from "../components/theme";

// Blank dark screen under the splash; the root layout's route guard sends
// the user to login, onboarding or the feed once the session is known.
export default function Index() {
  return <View style={{ flex: 1, backgroundColor: colors.background }} />;
}
