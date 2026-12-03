
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Circle, Marker, Region } from "react-native-maps";
import * as Location from "expo-location";
import { tr, type Lang } from "../../../lib/i18n";
import type { AppColors } from "../../../lib/theme";

type Props = {
  homeLat?: number;
  homeLng?: number;
  homeRadius?: number;
  accent?: string;
  lang: Lang;
  colors: AppColors;
  onSelectHome?: (lat: number, lng: number) => void;
  onClose: () => void;
};

export function RouteMapScreen({
  homeLat,
  homeLng,
  homeRadius = 150,
  accent = "#ef4444",
  lang,
  colors,
  onSelectHome,
  onClose,
}: Props) {
  const mapRef = useRef<MapView | null>(null);
  const active = useRef(true);
  const locating = useRef(false);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  const locateMe = async () => {
    if (locating.current) return;
    locating.current = true;
    setLoading(true);
    setError(null);
    setCoords(null);
    locationSubscription.current?.remove();
    locationSubscription.current = null;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        if (active.current) setError(tr(lang, "mapPermissionDenied"));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      if (!active.current) return;
      setCoords(next);
      mapRef.current?.animateToRegion(
        {
          ...next,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        450
      );
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 5000,
          distanceInterval: 10,
        },
        location => {
          if (!active.current) return;
          setCoords({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
        }
      );
      if (active.current) locationSubscription.current = subscription;
      else subscription.remove();
    } catch (locationError) {
      if (active.current) setError(tr(lang, "mapLocationError"));
      console.warn("Could not locate current device:", locationError);
    } finally {
      if (active.current) setLoading(false);
      locating.current = false;
    }
  };

  useEffect(() => {
    active.current = true;
    void locateMe();
    return () => {
      active.current = false;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, []);

  const initialRegion: Region | undefined = coords ? {
    latitude: coords.latitude,
    longitude: coords.longitude,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  } : undefined;
  const styles = makeStyles(colors);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{tr(lang, "mapTitle")}</Text>
          <Text style={styles.subtitle}>
            {coords
              ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
              : tr(lang, "mapSearching")}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>{tr(lang, "mapClose")}</Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        {initialRegion ? (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            showsUserLocation
            showsMyLocationButton={false}
          >
            {coords && <Marker coordinate={coords} title={tr(lang, "mapYou")} pinColor={accent} />}
            {homeLat != null && homeLng != null && (
            <>
              <Marker
                coordinate={{ latitude: homeLat, longitude: homeLng }}
                title={tr(lang, "homeLocation")}
              />
              <Circle
                center={{ latitude: homeLat, longitude: homeLng }}
                radius={homeRadius}
                strokeColor={accent}
                fillColor="rgba(239,68,68,0.16)"
              />
            </>
            )}
          </MapView>
        ) : (
          <View style={styles.emptyMap}>
            <Text style={styles.emptyText}>{tr(lang, "mapUnavailable")}</Text>
          </View>
        )}

        {loading && (
          <View style={styles.loaderPill}>
            <ActivityIndicator color="#fff" size="small" />
            <Text style={styles.loaderText}>{tr(lang, "mapFinding")}</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorPill}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.bottomControls}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr(lang, "mapMyLocation")}
            onPress={() => void locateMe()} style={styles.secondaryAction}>
            <Text style={styles.secondaryActionText}>🎯 {tr(lang, "mapMyLocation")}</Text>
          </Pressable>

          {coords && onSelectHome && (
            <Pressable accessibilityRole="button"
              onPress={() => onSelectHome(coords.latitude, coords.longitude)}
              style={[styles.primaryAction, { backgroundColor: accent }]}
            >
              <Text style={styles.primaryActionText}>🏠 {tr(lang, "mapSaveAsHome")}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: "800" },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  closeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  closeBtnText: { color: colors.text, fontWeight: "700" },
  mapWrap: { flex: 1, position: "relative" },
  emptyMap: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32, backgroundColor: colors.card },
  emptyText: { color: colors.muted, textAlign: "center" },
  loaderPill: {
    position: "absolute",
    top: 14,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(15,18,25,0.88)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loaderText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  errorPill: {
    position: "absolute",
    top: 14,
    alignSelf: "center",
    backgroundColor: "rgba(185,28,28,0.92)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  errorText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  bottomControls: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 24,
    flexDirection: "row",
    gap: 10,
  },
  secondaryAction: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  secondaryActionText: { color: colors.text, fontWeight: "800", fontSize: 14 },
  primaryAction: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  primaryActionText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
