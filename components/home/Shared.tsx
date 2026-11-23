import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { makeStyles } from "../../lib/theme";

export function Card({
  title,
  children,
  styles,
}: {
  title: string;
  children: React.ReactNode;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  styles,
  accent,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  styles: ReturnType<typeof makeStyles>;
  accent: string;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: accent },
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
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
  styles: ReturnType<typeof makeStyles>;
  accent: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.navItem, active && { backgroundColor: accent }]}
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
