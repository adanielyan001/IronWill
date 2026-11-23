import { useState, useEffect, useRef } from "react";
import { Alert, Modal, PanResponder, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { LANGS, Lang, tr } from "../../lib/i18n";
import { AppColors, hslToHex } from "../../lib/theme";
import { disableHomeAssistant, enableHomeAssistant } from "../../lib/location";
import { Settings, scheduleKeys, screenCopy } from "../../lib/home";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";

export function LanguageGate({
  settings,
  update,
  lang,
  colors,
  accent,
}: {
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("ironwill_language_selected").then((v) =>
      setOpen(v !== "1")
    );
  }, []);

  if (!open) return null;

  return (
    <Modal visible transparent animationType="fade">
      <View style={gateStyles.overlay}>
        <View style={[gateStyles.box, { backgroundColor: colors.card }]}>
          <Text style={[gateStyles.title, { color: colors.text }]}>
            {tr(lang, "languageFirst")}
          </Text>
          <Text style={[gateStyles.text, { color: colors.muted }]}>
            {tr(lang, "languageFirstText")}
          </Text>
          {LANGS.map((x) => (
            <Pressable
              key={x.code}
              onPress={async () => {
                const next = { ...settings, language: x.code };
                await update(next);
                await AsyncStorage.setItem("ironwill_language_selected", "1");
                setOpen(false);
              }}
              style={[
                gateStyles.lang,
                {
                  borderColor: colors.border,
                  backgroundColor: x.code === lang ? colors.soft : "transparent",
                },
              ]}
            >
              <Text style={{ fontSize: 18 }}>
                {x.code === "ru" ? "🇷🇺" : x.code === "en" ? "🇬🇧" : "🇦🇲"}
              </Text>
              <Text style={[gateStyles.langText, { color: colors.text }]}>
                {x.native}
              </Text>
              {x.code === lang && (
                <Text style={{ color: accent, fontWeight: "800" }}>✓</Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

export function SettingsModal({
  open,
  onClose,
  settings,
  update,
  lang,
  colors,
  accent,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: (s: Settings) => Promise<void>;
  lang: Lang;
  colors: AppColors;
  accent: string;
}) {
  const [local, setLocal] = useState(settings);

  useEffect(() => {
    setLocal(settings);
  }, [settings, open]);

  const save = async () => {
    await update(local);
    if (local.gpsEnabled) {
      try {
        await enableHomeAssistant(local);
      } catch (e: any) {
        await update({ ...local, gpsEnabled: false });
        Alert.alert(
          "IronWill",
          e?.message === "home-not-set"
            ? tr(lang, "setHome")
            : tr(lang, "permissionNeeded")
        );
        return;
      }
    } else {
      await disableHomeAssistant().catch(() => {});
    }
    onClose();
  };

  const setHome = async () => {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== "granted") throw new Error();
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        ...local,
        homeLat: loc.coords.latitude,
        homeLng: loc.coords.longitude,
      };
      setLocal(next);
      await update(next);
      Alert.alert("IronWill", tr(lang, "locationSaved"));
    } catch {
      Alert.alert("IronWill", tr(lang, "permissionNeeded"));
    }
  };

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }]}>
        <View style={modalStyles.head}>
          <Text style={[modalStyles.title, { color: colors.text }]}>
            {tr(lang, "settingsTitle")}
          </Text>
          <Pressable onPress={onClose}>
            <Text style={{ fontSize: 28, color: colors.muted }}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Section title={screenCopy[lang].schedule} colors={colors} />
          {scheduleKeys.map(key => (
            <View key={key}>
              <Text style={{ color: colors.text }}>{screenCopy[lang][key]}</Text>
              <TextInput accessibilityLabel={screenCopy[lang][key]} value={local.schedule[key] || ""}
                placeholder="09:00–18:00" placeholderTextColor={colors.muted}
                style={[modalStyles.input, { color: colors.text, borderColor: colors.border }]}
                onChangeText={value => setLocal(prev => ({ ...prev, schedule: { ...prev.schedule, [key]: value } }))} />
            </View>
          ))}
          <Section title={tr(lang, "language")} colors={colors} />
          <View style={modalStyles.wrap}>
            {LANGS.map((x) => (
              <Pressable
                key={x.code}
                onPress={() => setLocal({ ...local, language: x.code })}
                style={[
                  modalStyles.choice,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      x.code === local.language ? colors.soft : colors.card,
                  },
                ]}
              >
                <Text style={{ color: colors.text }}>{x.native}</Text>
              </Pressable>
            ))}
          </View>

          <Section title={tr(lang, "appearance")} colors={colors} />
          <View style={modalStyles.wrap}>
            {(
              [
                ["system", tr(lang, "system")],
                ["light", tr(lang, "light")],
                ["dark", tr(lang, "dark")],
              ] as const
            ).map(([k, label]) => (
              <Pressable
                key={k}
                onPress={() => setLocal({ ...local, themeMode: k })}
                style={[
                  modalStyles.choice,
                  {
                    borderColor: colors.border,
                    backgroundColor:
                      local.themeMode === k ? colors.soft : colors.card,
                  },
                ]}
              >
                <Text style={{ color: colors.text }}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <Section title={tr(lang, "accent")} colors={colors} />
          <Text style={[modalStyles.hint, { color: colors.muted }]}>
            {tr(lang, "accentHint")}
          </Text>
          <HueSlider
            value={local.accentHue}
            onChange={(v) => setLocal({ ...local, accentHue: v })}
          />
          <View
            style={[
              modalStyles.preview,
              { backgroundColor: hslToHex(local.accentHue, 82, 50) },
            ]}
          >
            <Text style={{ color: "#fff", fontWeight: "800" }}>IronWill</Text>
          </View>

          <Section title={tr(lang, "reminders")} colors={colors} />
          <Toggle
            label={tr(lang, "notifications")}
            value={local.notifications}
            onChange={async (v) => {
              setLocal({ ...local, notifications: v });
              if (v) await Notifications.requestPermissionsAsync();
            }}
            colors={colors}
            accent={accent}
          />
          <View style={{ height: 10 }} />
          <Text style={[modalStyles.label, { color: colors.text }]}>
            {tr(lang, "callMode")}
          </Text>
          <View style={modalStyles.wrap}>
            <Pressable
              onPress={() =>
                setLocal({ ...local, reminderMode: "notification" })
              }
              style={[
                modalStyles.choice,
                {
                  borderColor: colors.border,
                  backgroundColor:
                    local.reminderMode === "notification"
                      ? colors.soft
                      : colors.card,
                },
              ]}
            >
              <Text style={{ color: colors.text }}>
                {tr(lang, "notificationMode")}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocal({ ...local, reminderMode: "voice" })}
              style={[
                modalStyles.choice,
                {
                  borderColor: colors.border,
                  backgroundColor:
                    local.reminderMode === "voice" ? colors.soft : colors.card,
                },
              ]}
            >
              <Text style={{ color: colors.text }}>{tr(lang, "voiceMode")}</Text>
            </Pressable>
          </View>
          {local.reminderMode === "voice" && (
            <Text style={[modalStyles.hint, { color: colors.muted }]}>
              {tr(lang, "voiceModeHint")}
            </Text>
          )}

          <Section title={tr(lang, "gpsTitle")} colors={colors} />
          <Text style={[modalStyles.hint, { color: colors.muted }]}>
            {tr(lang, "gpsText")}
          </Text>
          <Toggle
            label={tr(lang, "gpsEnable")}
            value={local.gpsEnabled}
            onChange={(v) => setLocal({ ...local, gpsEnabled: v })}
            colors={colors}
            accent={accent}
          />
          <Pressable
            onPress={setHome}
            style={[
              modalStyles.action,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Text style={{ color: colors.text, fontWeight: "700" }}>
              📍 {local.homeLat ? tr(lang, "homeSet") : tr(lang, "setHome")}
            </Text>
          </Pressable>
          {local.homeLat && (
            <>
              <Text style={[modalStyles.label, { color: colors.text }]}>
                {tr(lang, "radius")}: {local.homeRadius} m
              </Text>
              <MiniSlider
                min={50}
                max={500}
                value={local.homeRadius}
                onChange={(v) => setLocal({ ...local, homeRadius: v })}
                accent={accent}
              />
              <Text style={[modalStyles.label, { color: colors.text }]}>
                {tr(lang, "returnTime")}: {local.returnTime}
              </Text>
              <View style={modalStyles.wrap}>
                {["19:00", "20:00", "21:00", "22:00"].map((tm) => (
                  <Pressable
                    key={tm}
                    onPress={() => setLocal({ ...local, returnTime: tm })}
                    style={[
                      modalStyles.choice,
                      {
                        borderColor: colors.border,
                        backgroundColor:
                          local.returnTime === tm ? colors.soft : colors.card,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.text }}>{tm}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ height: 8 }} />
              <TextInput
                value={local.returnTime}
                onChangeText={(v) => setLocal({ ...local, returnTime: v })}
                placeholder="20:00"
                placeholderTextColor={colors.muted}
                style={[
                  modalStyles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input || colors.card,
                  },
                ]}
              />
              <Text style={[modalStyles.label, { color: colors.text }]}>
                {tr(lang, "reminder")}
              </Text>
              <TextInput
                value={local.reminderText}
                onChangeText={(v) => setLocal({ ...local, reminderText: v })}
                placeholder={tr(lang, "reminderPlaceholder")}
                placeholderTextColor={colors.muted}
                multiline
                style={[
                  modalStyles.input,
                  {
                    height: 80,
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.input || colors.card,
                  },
                ]}
              />
              <Text style={[modalStyles.hint, { color: colors.muted }]}>
                {tr(lang, "gpsRequiresBuild")}
              </Text>
            </>
          )}

          <Pressable
            onPress={save}
            style={[modalStyles.save, { backgroundColor: accent }]}
          >
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>
              {tr(lang, "save")}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, colors }: { title: string; colors: AppColors }) {
  return (
    <Text style={[modalStyles.section, { color: colors.text }]}>{title}</Text>
  );
}

function Toggle({
  label,
  value,
  onChange,
  colors,
  accent,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  colors: AppColors;
  accent: string;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[
        modalStyles.toggle,
        { borderColor: colors.border, backgroundColor: colors.card },
      ]}
    >
      <Text style={{ color: colors.text, fontWeight: "700", flex: 1 }}>
        {label}
      </Text>
      <View
        style={[
          modalStyles.switch,
          { backgroundColor: value ? accent : colors.border },
        ]}
      >
        <View
          style={[
            modalStyles.knob,
            { transform: [{ translateX: value ? 20 : 2 }] },
          ]}
        />
      </View>
    </Pressable>
  );
}

function HueSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const width = useRef(1);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) =>
        onChange(
          Math.max(
            0,
            Math.min(360, (e.nativeEvent.locationX / width.current) * 360)
          )
        ),
      onPanResponderMove: (e) =>
        onChange(
          Math.max(
            0,
            Math.min(360, (e.nativeEvent.locationX / width.current) * 360)
          )
        ),
    })
  ).current;

  return (
    <View style={{ justifyContent: "center", marginVertical: 12 }}>
      <View
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={[modalStyles.hueTrack, { marginVertical: 0 }]}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              left: `${(i / 12) * 100}%`,
              width: `${100 / 12 + 0.5}%`,
              top: 0,
              bottom: 0,
              backgroundColor: hslToHex(i * 30, 82, 50),
            }}
          />
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          modalStyles.hueThumb,
          {
            top: -2,
            left: `${(value / 360) * 100}%`,
            backgroundColor: hslToHex(value, 82, 50),
          },
        ]}
      />
    </View>
  );
}

function MiniSlider({
  min,
  max,
  value,
  onChange,
  accent,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  accent: string;
}) {
  const width = useRef(1);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) =>
        onChange(
          Math.round(
            min +
              Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current)) *
                (max - min)
          )
        ),
      onPanResponderMove: (e) =>
        onChange(
          Math.round(
            min +
              Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current)) *
                (max - min)
          )
        ),
    })
  ).current;

  return (
    <View
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      {...pan.panHandlers}
      style={modalStyles.miniTrack}
    >
      <View
        style={{
          height: "100%",
          width: `${((value - min) / (max - min)) * 100}%`,
          backgroundColor: accent,
          borderRadius: 8,
        }}
      />
      <View
        style={[
          modalStyles.miniThumb,
          {
            left: `${((value - min) / (max - min)) * 100}%`,
            backgroundColor: accent,
          },
        ]}
      />
    </View>
  );
}

const gateStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,.55)",
    justifyContent: "center",
    padding: 20,
  },
  box: {
    borderRadius: 24,
    padding: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 8,
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 18,
  },
  lang: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 10,
  },
  langText: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
  },
});

const modalStyles = StyleSheet.create({
  head: {
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
  },
  section: {
    fontSize: 17,
    fontWeight: "900",
    marginTop: 18,
    marginBottom: 10,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choice: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 12,
    marginBottom: 7,
  },
  toggle: {
    minHeight: 52,
    padding: 12,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  switch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
  action: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  save: {
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 24,
  },
  preview: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  hueTrack: {
    height: 22,
    borderRadius: 11,
    marginVertical: 12,
    overflow: "hidden",
    backgroundColor: "red",
    position: "relative",
  },
  hueThumb: {
    position: "absolute",
    top: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: "#fff",
    marginLeft: -13,
  },
  miniTrack: {
    height: 8,
    borderRadius: 8,
    backgroundColor: "#e7e5e4",
    marginVertical: 10,
    position: "relative",
  },
  miniThumb: {
    position: "absolute",
    top: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
  },
});
