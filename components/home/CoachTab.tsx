import { Text, TextInput, View } from "react-native";
import { Lang, tr } from "../../lib/i18n";
import { AppColors, makeStyles } from "../../lib/theme";
import { Card, Button } from "./Shared";

type Props = {
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
  lang: Lang;
  coach: string;
  coachInput: string;
  setCoachInput: (value: string) => void;
  loading: boolean;
  coachAsk: () => void;
};

export function CoachTab({
  styles,
  colors,
  accent,
  lang,
  coach,
  coachInput,
  setCoachInput,
  loading,
  coachAsk
}: Props) {
  return (
    <Card title="AI Coach" styles={styles}>
      <Text style={styles.text}>{tr(lang, "coachIntro")}</Text>
      {coach ? (
        <View style={[styles.answer, { backgroundColor: colors.soft }]}>
          <Text style={styles.text}>{coach}</Text>
        </View>
      ) : null}
      <TextInput
        value={coachInput}
        onChangeText={setCoachInput}
        multiline
        placeholder={tr(lang, "coachPlaceholder")}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          {
            height: 110,
            textAlignVertical: "top",
            color: colors.text,
            borderColor: colors.border,
            backgroundColor: colors.input,
          },
        ]}
      />
      <Button
        title={loading ? "…" : tr(lang, "ask")}
        onPress={coachAsk}
        disabled={loading}
        styles={styles}
        accent={accent}
      />
    </Card>
  );
}
