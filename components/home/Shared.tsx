import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type ColorValue,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import type { makeStyles } from "../../lib/theme";

type Styles = ReturnType<typeof makeStyles>;
type CardStyles = { card: StyleProp<ViewStyle>; cardTitle: StyleProp<TextStyle> };
type ButtonStyles = {
  button: StyleProp<ViewStyle>;
  secondaryButton: StyleProp<ViewStyle>;
  pressed: StyleProp<ViewStyle>;
  disabled: StyleProp<ViewStyle>;
  buttonText: StyleProp<TextStyle>;
  secondaryButtonText: StyleProp<TextStyle>;
};
type FieldStyles = { microLabel: { color?: ColorValue }; input: StyleProp<TextStyle> };

export function Card({
  title,
  children,
  styles,
}: {
  title: string;
  children: React.ReactNode;
  styles: CardStyles;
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
  styles: ButtonStyles;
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

export function TextField({ styles, style, ...props }: TextInputProps & { styles: FieldStyles }) {
  return (
    <TextInput
      placeholderTextColor={styles.microLabel.color}
      {...props}
      style={[styles.input, style]}
    />
  );
}

type NavSymbol = { icon: React.ComponentProps<typeof Ionicons>["name"]; emoji?: never }
  | { emoji: string; icon?: never };

export function Nav({
  icon,
  emoji,
  label,
  active,
  onPress,
  styles,
  accent,
}: NavSymbol & {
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
      {icon !== undefined ? (
        <Ionicons name={icon} size={18} color={active ? styles.navTextOn.color : styles.navText.color} />
      ) : (
        <Text accessible={false} style={{ fontSize: 13, marginBottom: 2 }}>{emoji}</Text>
      )}
      <Text
        numberOfLines={1}
        style={[styles.navText, active && styles.navTextOn]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
