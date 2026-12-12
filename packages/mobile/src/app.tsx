import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, StatusBar, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { mobileEntry, webEntry } from "@pi-desktop/platform/pairing";
import { copy } from "./copy";
import { PairingScanner } from "./pairing-scanner";
import { Action, Screen, useColors } from "./screen";
import { StartupLoading } from "./startup-loading";
import { WorkspaceWebView } from "./workspace-webview";

const entryKey = "pi-desktop.web-entry";

export function App() {
  const colors = useColors();
  const [entry, setEntry] = useState<URL | null>();
  const [loadedEntry, setLoadedEntry] = useState<string>();
  const [scannerOpen, setScannerOpen] = useState(false);
  const loading = entry === undefined || (entry !== null && loadedEntry !== entry.href);

  useEffect(() => {
    let mounted = true;
    void getItemAsync(entryKey).then(
      (value) => {
        if (mounted) setEntry(value ? webEntry(value) : null);
      },
      () => {
        if (mounted) setEntry(null);
      },
    );
    return () => {
      mounted = false;
    };
  }, []);

  async function openWorkspace(url: URL) {
    setScannerOpen(false);
    setEntry(url);
    try {
      await setItemAsync(entryKey, mobileEntry(url).href);
    } catch {
      Alert.alert(copy.saveError);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={colors.dark ? "light-content" : "dark-content"} />
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {entry ? (
            <WorkspaceWebView
              key={entry.href}
              entry={entry}
              onScan={() => setScannerOpen(true)}
              onLoadingChange={(pending) => setLoadedEntry(pending ? undefined : entry.href)}
            />
          ) : entry === null ? (
            <Screen title="Pi Mobile" detail={copy.showCode}>
              <Action primary label={copy.scan} onPress={() => setScannerOpen(true)} />
            </Screen>
          ) : null}
          {loading && <StartupLoading />}
        </KeyboardAvoidingView>
        {scannerOpen && (
          <PairingScanner onClose={() => setScannerOpen(false)} onScan={(url) => void openWorkspace(url)} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
