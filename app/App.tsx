import { StatusBar, StyleSheet } from "react-native";
import { Colors } from "./src/theme";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AppDataProvider } from "./src/context/AppDataContext";
import AppNavigator from "./src/navigation/AppNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <AppDataProvider>
        <SafeAreaView style={styles.container}>
          <AppNavigator />
        </SafeAreaView>
      </AppDataProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
