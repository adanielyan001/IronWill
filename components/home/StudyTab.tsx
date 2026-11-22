import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Lang, tr } from "../../lib/i18n";
import { AppColors, makeStyles } from "../../lib/theme";
import { ai } from "../../lib/ai";
import { Card, Button } from "./Shared";

export function StudyTab({
  lang,
  styles,
  colors,
  accent,
}: {
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
}) {
  const [text, setText] = useState("");
  const [cards, setCards] = useState<{ q: string; a: string }[]>([]);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const toggleCard = (i: number) =>
    setRevealed((prev) => ({ ...prev, [i]: !prev[i] }));

  const revealedCount = Object.values(revealed).filter(Boolean).length;

  return (
    <>
      <Card title={tr(lang, "studyTitle")} styles={styles}>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={tr(lang, "studyPlaceholder")}
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            {
              height: 140,
              textAlignVertical: "top",
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.input,
            },
          ]}
        />
        <Button
          title={busy ? tr(lang, "aiCards") : tr(lang, "flashcards")}
          disabled={busy || !text.trim()}
          onPress={async () => {
            setBusy(true);
            try {
              const r = await ai("study", {
                text: text.slice(0, 12000),
                language: lang,
              });
              setCards(r.cards || []);
              setRevealed({});
            } catch (e: any) {
              Alert.alert("AI", e?.message || tr(lang, "aiError"));
            } finally {
              setBusy(false);
            }
          }}
          styles={styles}
          accent={accent}
        />
      </Card>

      {cards.length > 0 && (
        <Card
          title={`Flashcards • ${revealedCount}/${cards.length}`}
          styles={styles}
        >
          {cards.map((c, i) => {
            const open = !!revealed[i];
            return (
              <Pressable
                key={i}
                onPress={() => toggleCard(i)}
                style={[
                  styles.flashcard,
                  {
                    borderColor: open ? accent : colors.border,
                    backgroundColor: open ? colors.soft : colors.input,
                  },
                ]}
              >
                <View style={styles.flashHead}>
                  <Text style={[styles.flashBadge, { color: accent }]}>
                    #{i + 1}
                  </Text>
                  <Text style={styles.small}>{open ? "▲" : "▼"}</Text>
                </View>
                <Text style={styles.taskTitle}>{c.q}</Text>
                {open && (
                  <View
                    style={[
                      styles.flashAnswer,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text style={styles.text}>{c.a}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </Card>
      )}
    </>
  );
}
