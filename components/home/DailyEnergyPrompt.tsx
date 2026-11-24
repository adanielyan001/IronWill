import { useEffect, useState } from "react";
import { AppState, Modal, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Lang } from "../../lib/i18n";
import type { makeStyles } from "../../lib/theme";
import { Card } from "./Shared";

const storageKey = "ironwill_last_energy_prompt_day";
const labels = {
  en: { question: "How’s your energy today?", low: "Low", high: "High", skip: "Skip today" },
  ru: { question: "Сколько у тебя энергии сегодня?", low: "Мало", high: "Много", skip: "Пропустить сегодня" },
  hy: { question: "Այսօր որքա՞ն էներգիա ունես։", low: "Քիչ", high: "Շատ", skip: "Այսօր բաց թողնել" },
};

function localDay() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join("-");
}

type Props = {
  enabled: boolean;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  onSelect: (level: number) => void;
};

export function DailyEnergyPrompt({ enabled, lang, styles, onSelect }: Props) {
  const [day, setDay] = useState(localDay);
  const [lastShown, setLastShown] = useState<string | null>();
  const [dismissed, setDismissed] = useState<string>();
  const [openDay, setOpenDay] = useState<string>();
  const copy = labels[lang];

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey)
      .then(value => { if (mounted) setLastShown(value); })
      .catch(error => console.warn("Could not read daily energy check-in", error));
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") setDay(localDay());
    });
    return () => { mounted = false; subscription.remove(); };
  }, []);

  const visible = enabled && lastShown !== undefined && dismissed !== day &&
    (lastShown !== day || openDay === day);
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setDismissed(day)}
      key={day} onShow={() => {
        setOpenDay(day);
        setLastShown(day);
        AsyncStorage.setItem(storageKey, day).catch(error => console.warn("Could not save daily energy check-in", error));
      }}>
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: "#0008", padding: 20 }}>
        <Card styles={styles} title={copy.question}>
          <View style={styles.row}>
            {[1, 2, 3, 4, 5].map(level => (
              <Pressable key={level} accessibilityRole="button" style={styles.energy}
                onPress={() => { setDismissed(day); onSelect(level); }}>
                <Text style={styles.text}>{level}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.energyScaleLabels}>
            <Text style={styles.microLabel}>1 · {copy.low}</Text>
            <Text style={styles.microLabel}>5 · {copy.high}</Text>
          </View>
          <Pressable accessibilityRole="button" style={styles.presetChip} onPress={() => setDismissed(day)}>
            <Text style={styles.presetChipText}>{copy.skip}</Text>
          </Pressable>
        </Card>
      </View>
    </Modal>
  );
}
