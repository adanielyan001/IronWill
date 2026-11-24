import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { type Lang, tr } from "../../lib/i18n";
import { featureCopy } from "../../lib/featureCopy";
import { setAccessToken } from "../../lib/proxyAccess";
import type { AppColors } from "../../lib/theme";

export function ProxyAccessField({ lang, colors }: { lang: Lang; colors: AppColors }) {
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const labels = featureCopy[lang];
  return <View style={{ gap: 8, paddingVertical: 8 }}>
    <Text style={{ color: colors.text }}>{labels.access}</Text>
    <TextInput accessibilityLabel={labels.access} secureTextEntry autoCapitalize="none" autoCorrect={false}
      editable={!busy} value={draft} onChangeText={value => { setDraft(value); setSaved(false); }}
      style={{ color: colors.text, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10 }} />
    <Pressable accessibilityRole="button" disabled={busy || !draft.trim()} onPress={async () => {
      setBusy(true);
      try { await setAccessToken(draft); setDraft(""); setSaved(true); }
      catch { Alert.alert("IronWill", tr(lang, "aiError")); }
      finally { setBusy(false); }
    }}><Text style={{ color: colors.text }}>{saved ? "✓ " : ""}{labels.connect}</Text></Pressable>
  </View>;
}
