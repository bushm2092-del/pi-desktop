import { useEffect, useRef, useState } from "react";
import { BackHandler, Linking } from "react-native";
import { WebView } from "react-native-webview";
import { scanPairingMessage } from "@pi-desktop/platform/pairing";
import { copy } from "./copy";
import { Action, Screen, useColors } from "./screen";

export function WorkspaceWebView({
  entry,
  onScan,
  onLoadingChange,
}: {
  entry: URL;
  onScan: () => void;
  onLoadingChange: (loading: boolean) => void;
}) {
  const view = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const colors = useColors();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current || !view.current) return false;
      view.current.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  function sameOrigin(value: string) {
    try {
      return new URL(value).origin === entry.origin;
    } catch {
      return false;
    }
  }

  function openExternal(value: string) {
    if (/^https?:\/\//i.test(value)) void Linking.openURL(value).catch(() => {});
  }

  function fail() {
    setFailed(true);
    onLoadingChange(false);
  }

  if (failed) {
    return (
      <Screen detail={copy.loadError}>
        <Action
          primary
          label={copy.retry}
          onPress={() => {
            onLoadingChange(true);
            setFailed(false);
          }}
        />
        <Action label={copy.scanAgain} onPress={onScan} />
      </Screen>
    );
  }

  return (
    <WebView<object>
      ref={view}
      style={{ backgroundColor: colors.background }}
      source={{ uri: entry.href }}
      originWhitelist={["*"]}
      allowFileAccess={false}
      mixedContentMode="never"
      domStorageEnabled
      contentInsetAdjustmentBehavior="never"
      onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
        if (isTopFrame === false || sameOrigin(url)) return true;
        openExternal(url);
        return false;
      }}
      onOpenWindow={({ nativeEvent }) => openExternal(nativeEvent.targetUrl)}
      onNavigationStateChange={(state) => {
        canGoBack.current = state.canGoBack;
      }}
      onMessage={({ nativeEvent }) => {
        if (sameOrigin(nativeEvent.url) && nativeEvent.data === scanPairingMessage) onScan();
      }}
      onLoad={() => onLoadingChange(false)}
      onError={fail}
      onHttpError={({ nativeEvent }) => {
        if (nativeEvent.url.split("#")[0] === entry.href.split("#")[0]) fail();
      }}
      onContentProcessDidTerminate={fail}
      onRenderProcessGone={fail}
    />
  );
}
