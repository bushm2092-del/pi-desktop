import { useRef, useState } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Linking, Modal, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { readPairing, webEntry } from "@pi-desktop/platform/pairing";
import { copy } from "./copy";
import { Action, Screen, useColors } from "./screen";

export function PairingScanner({ onClose, onScan }: { onClose: () => void; onScan: (url: URL) => void }) {
  const colors = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const [invalid, setInvalid] = useState(false);
  const [editingLink, setEditingLink] = useState(false);
  const [link, setLink] = useState("");
  const scanned = useRef(false);

  function scan(data: string) {
    if (scanned.current) return;
    scanned.current = true;
    const url = webEntry(data);
    if (url && readPairing(url)) onScan(url);
    else setInvalid(true);
  }

  return (
    <Modal onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.heading, { color: colors.foreground }]}>
              {copy.scan}
            </Text>
            <Action label={copy.cancel} onPress={onClose} />
          </View>
          {editingLink ? (
            <Screen detail={invalid ? copy.invalidCode : undefined}>
              <TextInput
                accessibilityLabel={copy.enterLink}
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                keyboardType="url"
                style={[styles.input, { borderColor: colors.secondary, color: colors.foreground }]}
                value={link}
                onChangeText={(value) => {
                  scanned.current = false;
                  setLink(value);
                  setInvalid(false);
                }}
                onSubmitEditing={() => scan(link)}
              />
              <Action primary label={copy.connect} onPress={() => scan(link)} />
            </Screen>
          ) : permission?.granted && !invalid ? (
            <View style={styles.preview}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={({ data }) => scan(data)}
              />
              <View pointerEvents="none" style={styles.target}>
                <View style={styles.frame} />
              </View>
            </View>
          ) : (
            <Screen detail={invalid ? copy.invalidCode : copy.cameraPermission}>
              {invalid ? (
                <Action
                  primary
                  label={copy.scanAgain}
                  onPress={() => {
                    scanned.current = false;
                    setInvalid(false);
                  }}
                />
              ) : (
                permission && (
                  <Action
                    primary
                    label={permission.canAskAgain ? copy.allowCamera : copy.openSettings}
                    onPress={() =>
                      void (permission.canAskAgain ? requestPermission() : Linking.openSettings())
                    }
                  />
                )
              )}
            </Screen>
          )}
          {!editingLink && (
            <Action
              label={copy.enterLink}
              onPress={() => {
                scanned.current = false;
                setInvalid(false);
                setEditingLink(true);
              }}
            />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingStart: 16,
  },
  heading: { fontSize: 18, fontWeight: "600", flexShrink: 1 },
  preview: { flex: 1, backgroundColor: "#000" },
  target: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  input: { width: "100%", maxWidth: 360, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16 },
  frame: {
    width: "64%",
    maxWidth: 280,
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 20,
  },
});
