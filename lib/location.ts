import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

export const GEO_TASK = "ironwill-home-geofence";
const SETTINGS_KEY = "ironwill_settings_v2";
const REMINDER_ID_KEY = "ironwill_home_reminder_id";

type Settings = {
  gpsEnabled: boolean; homeLat?: number; homeLng?: number; homeRadius: number; returnTime: string; reminderText: string;
};

function nextReturnTime(time: string) {
  const [h,m] = time.split(":").map(Number);
  const d = new Date(); d.setHours(h || 20, m || 0, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate()+1);
  return d;
}

async function scheduleHomeReminder(settings: Settings) {
  const old = await AsyncStorage.getItem(REMINDER_ID_KEY);
  if (old) await Notifications.cancelScheduledNotificationAsync(old).catch(()=>{});
  const when = nextReturnTime(settings.returnTime);
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: "IronWill", body: settings.reminderText || "Пора домой. Твоя цель ждёт тебя.", data: { type: "home-reminder" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
  await AsyncStorage.setItem(REMINDER_ID_KEY, id);
}

TaskManager.defineTask(GEO_TASK, async ({ data, error }) => {
  if (error) return;
  const event = data as any;
  const region = event?.region;
  const settingsRaw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!settingsRaw || !region) return;
  const settings: Settings = JSON.parse(settingsRaw);
  if (!settings.gpsEnabled) return;
  if (event.eventType === Location.GeofencingEventType.Exit) {
    const now = new Date();
    const [h,m] = settings.returnTime.split(":").map(Number);
    const cutoff = new Date(); cutoff.setHours(h || 20, m || 0, 0, 0);
    if (now >= cutoff) {
      await Notifications.scheduleNotificationAsync({
        content: { title: "IronWill", body: settings.reminderText || "Пора домой. Твоя цель ждёт тебя.", data: { type: "home-reminder" } },
        trigger: null,
      });
    } else {
      await scheduleHomeReminder(settings);
    }
  }
  if (event.eventType === Location.GeofencingEventType.Enter) {
    const old = await AsyncStorage.getItem(REMINDER_ID_KEY);
    if (old) await Notifications.cancelScheduledNotificationAsync(old).catch(()=>{});
    await AsyncStorage.removeItem(REMINDER_ID_KEY);
  }
});

export async function enableHomeAssistant(settings: Settings) {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== "granted") throw new Error("location-permission");
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== "granted") throw new Error("background-location-permission");
  if (settings.homeLat == null || settings.homeLng == null) throw new Error("home-not-set");
  await Location.startGeofencingAsync(GEO_TASK, [{
    identifier: "home", latitude: settings.homeLat, longitude: settings.homeLng,
    radius: settings.homeRadius, notifyOnEnter: true, notifyOnExit: true,
  }]);
}

export async function disableHomeAssistant() {
  const registered = await Location.hasStartedGeofencingAsync(GEO_TASK).catch(()=>false);
  if (registered) await Location.stopGeofencingAsync(GEO_TASK);
  const old = await AsyncStorage.getItem(REMINDER_ID_KEY);
  if (old) await Notifications.cancelScheduledNotificationAsync(old).catch(()=>{});
  await AsyncStorage.removeItem(REMINDER_ID_KEY);
}
