import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import MapView, { Marker, Polyline, Region } from "react-native-maps";
import { tr, type Lang } from "../../lib/i18n";
import {
  isArchiveTrackingEnabled,
  readArchivePoints,
  startArchiveTracking,
  stopArchiveTracking,
  type ArchivePoint,
} from "../../lib/movementArchive";
import { findArchiveStops, type ArchiveStop } from "../../lib/movementArchiveStops";
import type { AppColors } from "../../lib/theme";

type Props = {
  lang: Lang;
  colors: AppColors;
  accent: string;
};

const ARCHIVE_COLOR = "#777b91";

function dateKey(timestamp: number) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getArchiveDays(lang: Lang) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const locale = lang === "hy" ? "hy-AM" : lang === "ru" ? "ru-RU" : "en-US";
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return {
      key: dateKey(date.getTime()),
      label: date.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }),
    };
  });
}

function formatTime(timestamp: number, lang: Lang) {
  const locale = lang === "hy" ? "hy-AM" : lang === "ru" ? "ru-RU" : "en-US";
  return new Date(timestamp).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDay(timestamp: number, lang: Lang) {
  const locale = lang === "hy" ? "hy-AM" : lang === "ru" ? "ru-RU" : "en-US";
  return new Date(timestamp).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatDuration(milliseconds: number, lang: Lang) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (lang === "hy") return hours ? `${hours} ժ ${minutes} ր` : `${minutes} ր`;
  if (lang === "ru") return hours ? `${hours} ч ${minutes} мин` : `${minutes} мин`;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function MovementArchive({ lang, colors, accent }: Props) {
  const [points, setPoints] = useState<ArchivePoint[]>([]);
  const [selectedDay, setSelectedDay] = useState("all");
  const [selectedStop, setSelectedStop] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const mapRef = useRef<MapView | null>(null);
  const styles = makeStyles(colors);
  const days = useMemo(() => getArchiveDays(lang), [lang]);

  const loadArchive = useCallback(async () => {
    setError(null);
    try {
      const [storedPoints, isTracking] = await Promise.all([
        readArchivePoints(),
        isArchiveTrackingEnabled(),
      ]);
      setPoints(storedPoints);
      setTracking(isTracking);
    } catch (loadError) {
      console.error("Could not load movement archive:", loadError);
      setError(tr(lang, "archiveLoadError"));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  const visiblePoints = useMemo(
    () => points.filter(point => selectedDay === "all" || dateKey(point.timestamp) === selectedDay),
    [points, selectedDay]
  );
  const stops = useMemo(() => findArchiveStops(visiblePoints), [visiblePoints]);
  const initialRegion: Region | undefined = visiblePoints.length
    ? {
        latitude: visiblePoints[visiblePoints.length - 1].latitude,
        longitude: visiblePoints[visiblePoints.length - 1].longitude,
        latitudeDelta: 0.025,
        longitudeDelta: 0.025,
      }
    : undefined;

  useEffect(() => {
    if (visiblePoints.length > 1) {
      mapRef.current?.fitToCoordinates(visiblePoints, {
        edgePadding: { top: 32, right: 32, bottom: 32, left: 32 },
        animated: true,
      });
    }
  }, [visiblePoints]);

  const toggleTracking = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      if (tracking) {
        await stopArchiveTracking();
        setTracking(false);
      } else {
        await startArchiveTracking();
        setTracking(true);
      }
    } catch (trackingError) {
      console.error("Could not update movement archive tracking:", trackingError);
      setError(tr(lang, trackingError instanceof Error
        && (trackingError.message === "foreground-location-permission"
          || trackingError.message === "background-location-permission")
        ? "archivePermissionDenied"
        : "archiveTrackingError"));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const selectStop = (stop: ArchiveStop) => {
    setSelectedStop(stop.id);
    mapRef.current?.animateToRegion({
      latitude: stop.latitude,
      longitude: stop.longitude,
      latitudeDelta: 0.008,
      longitudeDelta: 0.008,
    }, 350);
  };

  const selectedStopIndex = stops.findIndex(stop => stop.id === selectedStop);

  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{tr(lang, "archiveTitle")}</Text>
        <View style={styles.trackingToggle}>
          {busy && <ActivityIndicator size="small" color={accent} />}
          <Switch
            accessibilityLabel={tr(lang, "archiveTrackingToggle")}
            disabled={busy || loading}
            onValueChange={() => void toggleTracking()}
            trackColor={{ false: colors.border, true: accent }}
            thumbColor={tracking ? colors.onAccent : colors.card}
            ios_backgroundColor={colors.border}
            value={tracking}
          />
        </View>
      </View>
      <Text style={styles.hint}>{tr(lang, "archiveTrackingInfo")}</Text>

      <View style={styles.legend}>
        <View style={styles.legendSwatch} />
        <Text style={styles.legendText}>{tr(lang, "archiveLegend")}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayFilters}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => { setSelectedDay("all"); setSelectedStop(null); }}
          style={[styles.dayChip, selectedDay === "all" && styles.dayChipActive]}
        >
          <Text style={[styles.dayChipText, selectedDay === "all" && styles.dayChipTextActive]}>
            {tr(lang, "archiveAllDays")}
          </Text>
        </Pressable>
        {days.map(day => (
          <Pressable
            key={day.key}
            accessibilityRole="button"
            onPress={() => { setSelectedDay(day.key); setSelectedStop(null); }}
            style={[styles.dayChip, selectedDay === day.key && styles.dayChipActive]}
          >
            <Text style={[styles.dayChipText, selectedDay === day.key && styles.dayChipTextActive]}>
              {day.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {initialRegion ? (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          onMapReady={() => {
            if (visiblePoints.length > 1) {
              mapRef.current?.fitToCoordinates(visiblePoints, {
                edgePadding: { top: 32, right: 32, bottom: 32, left: 32 },
                animated: false,
              });
            }
          }}
        >
          {visiblePoints.length > 1 && (
            <Polyline coordinates={visiblePoints} strokeColor={ARCHIVE_COLOR} strokeWidth={4} />
          )}
          {stops.map((stop, index) => (
            <Marker
              key={stop.id}
              coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
              title={`${tr(lang, "archiveStop")} ${index + 1}`}
              pinColor={selectedStop === stop.id ? accent : ARCHIVE_COLOR}
              onPress={() => selectStop(stop)}
            />
          ))}
        </MapView>
      ) : (
        <View style={styles.emptyMap}>
          {loading
            ? <ActivityIndicator color={accent} />
            : <Text style={styles.emptyText}>{tr(lang, "archiveNoData")}</Text>}
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.sectionTitle}>{tr(lang, "archiveStops")}</Text>
      {!loading && stops.length === 0 && (
        <Text style={styles.emptyText}>{tr(lang, "archiveNoStops")}</Text>
      )}
      {stops.map((stop, index) => {
        const previous = stops[index - 1];
        const isSelected = stop.id === selectedStop;
        return (
          <Pressable
            key={stop.id}
            accessibilityRole="button"
            onPress={() => selectStop(stop)}
            style={[styles.stopCard, isSelected && styles.stopCardSelected]}
          >
            <Text style={styles.stopTitle}>
              {tr(lang, "archiveStop")} {index + 1}{isSelected ? ` · ${tr(lang, "archiveSelected")}` : ""}
            </Text>
            <Text style={styles.stopDate}>{formatDay(stop.arrival, lang)}</Text>
            <Text style={styles.coordinates}>
              {stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}
            </Text>
            <Text style={styles.detail}>
              {tr(lang, "archiveArrival")}: {formatTime(stop.arrival, lang)}
              {"  ·  "}
              {tr(lang, "archiveDeparture")}: {formatTime(stop.departure, lang)}
            </Text>
            <Text style={styles.detail}>
              {tr(lang, "archiveDwell")}: {formatDuration(stop.departure - stop.arrival, lang)}
            </Text>
            {previous && (
              <Text style={styles.detail}>
                {tr(lang, "archiveTravel")}: {formatDuration(stop.arrival - previous.departure, lang)}
              </Text>
            )}
          </Pressable>
        );
      })}
      {selectedStopIndex >= 0 && (
        <Text style={styles.selectionHint}>{tr(lang, "archiveSelectedHint")}</Text>
      )}
      {loading && points.length > 0 && <ActivityIndicator color={accent} />}
      {error && (
        <Pressable accessibilityRole="button" onPress={() => void loadArchive()}>
          <Text style={[styles.retry, { color: accent }]}>{tr(lang, "retry")}</Text>
        </Pressable>
      )}
      <View style={styles.bottomSpace} />
    </View>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  root: { gap: 12, paddingBottom: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { flex: 1, color: colors.text, fontSize: 22, fontWeight: "900" },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  trackingToggle: { flexDirection: "row", alignItems: "center", gap: 6 },
  legend: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendSwatch: { width: 18, height: 4, borderRadius: 2, backgroundColor: ARCHIVE_COLOR },
  legendText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  dayFilters: { gap: 8, paddingRight: 8 },
  dayChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  dayChipActive: { backgroundColor: colors.soft, borderColor: colors.border },
  dayChipText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  dayChipTextActive: { color: colors.text },
  map: { height: 270, borderRadius: 18, overflow: "hidden" },
  emptyMap: {
    height: 180,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: colors.card,
    padding: 20,
  },
  emptyText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  error: { color: "#b91c1c", fontSize: 13, fontWeight: "600" },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: "800", marginTop: 4 },
  stopCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 14,
    gap: 5,
  },
  stopCardSelected: { borderColor: ARCHIVE_COLOR, borderWidth: 2 },
  stopTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  stopDate: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  coordinates: { color: colors.muted, fontSize: 12, fontVariant: ["tabular-nums"] },
  detail: { color: colors.text, fontSize: 12, lineHeight: 18 },
  selectionHint: { color: colors.muted, fontSize: 12 },
  retry: { textAlign: "center", fontSize: 13, fontWeight: "800", padding: 8 },
  bottomSpace: { height: 12 },
});
