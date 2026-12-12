import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";

export function useColors() {
  const dark = useColorScheme() === "dark";
  return {
    dark,
    background: dark ? "#0d0d0d" : "#fff",
    foreground: dark ? "#fff" : "#0d0d0d",
    secondary: dark ? "#afafaf" : "#5d5d5d",
  };
}

export function Screen({
  title,
  detail,
  children,
}: {
  title?: string;
  detail?: string;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {title && (
        <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>
          {title}
        </Text>
      )}
      {detail && <Text style={[styles.detail, { color: colors.secondary }]}>{detail}</Text>}
      {children}
    </View>
  );
}

export function Action({
  label,
  onPress,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: colors.foreground },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, { color: primary ? colors.background : colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  title: { fontSize: 26, fontWeight: "600", textAlign: "center" },
  detail: { fontSize: 16, textAlign: "center", lineHeight: 23, maxWidth: 320 },
  button: {
    minHeight: 48,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 24,
  },
  label: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  pressed: { opacity: 0.75 },
});
