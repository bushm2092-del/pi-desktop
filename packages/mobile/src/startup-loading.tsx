import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { startupDocument, startupFrameMessage } from "@pi-desktop/platform/loading";
import { copy } from "./copy";
import { useColors } from "./screen";

const startup = {
  light: { html: startupDocument("light") },
  dark: { html: startupDocument("dark") },
};

export function StartupLoading() {
  const colors = useColors();
  const [drawn, setDrawn] = useState(false);
  const source = startup[colors.dark ? "dark" : "light"];

  return (
    <View
      style={[styles.overlay, { backgroundColor: colors.background }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={copy.loading}
    >
      <WebView
        source={source}
        containerStyle={styles.frame}
        style={[styles.frame, { opacity: drawn ? 1 : 0 }]}
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={({ url }) => url === "about:blank" || url.startsWith("data:text/html")}
        onMessage={({ nativeEvent }) => {
          if (nativeEvent.data === startupFrameMessage) setDrawn(true);
        }}
        allowFileAccess={false}
        mixedContentMode="never"
        scrollEnabled={false}
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill },
  frame: { ...StyleSheet.absoluteFill, backgroundColor: "transparent" },
});
