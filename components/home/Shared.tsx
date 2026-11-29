import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import type { makeStyles } from "../../lib/theme";

type Styles = ReturnType<typeof makeStyles>;

export function Card({
  title,
  children,
  styles,
}: {
  title: string;
  children: React.ReactNode;
  styles: Styles;
}) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled = false,
  variant = "primary",
  styles,
  accent,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  styles: Styles;
  accent: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" ? styles.secondaryButton : { backgroundColor: accent },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, variant === "secondary" && styles.secondaryButtonText]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function TextField({ styles, style, ...props }: TextInputProps & { styles: Styles }) {
  return (
    <TextInput
      placeholderTextColor={styles.microLabel.color}
      {...props}
      style={[styles.input, style]}
    />
  );
}

export function Nav({
  icon,
  label,
  active,
  onPress,
  styles,
  accent,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  active: boolean;
  onPress: () => void;
  styles: Styles;
  accent: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.navItem, active && { backgroundColor: accent }, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={18} color={active ? styles.navTextOn.color : styles.navText.color} />
      <Text
        numberOfLines={1}
        style={[styles.navText, active && styles.navTextOn]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
