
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
import type { RouteStop } from "./mockItinerary";

type Props = {
  itinerary?: RouteStop[];
  homeLat?: number;
  homeLng?: number;
  homeRadius?: number;
  accent?: string;
  onSelectHome?: (lat: number, lng: number) => void;
  onClose: () => void;
};

export function RouteMapScreen({
  homeLat,
  homeLng,
  homeRadius = 150,
  accent = "#ef4444",
  onSelectHome,
  onClose,
}: Props) {
  const mapRef = useRef<MapView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    homeLat && homeLng ? { latitude: homeLat, longitude: homeLng } : null
  );

  const locateMe = async () => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Location permission denied");
        setLoading(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setCoords(next);
      mapRef.current?.animateToRegion(
        {
          ...next,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        450
      );
    } catch {
      setError("Could not get GPS location");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void locateMe();
  }, []);

  const initialRegion: Region = {
    latitude: coords?.latitude ?? 40.8074,
    longitude: coords?.longitude ?? 44.497,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>GPS & Live Map</Text>
          <Text style={styles.subtitle}>
            {coords
              ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
              : "Searching GPS…"}
          </Text>
        </View>
        <Pressable onPress={onClose} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>Close</Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={initialRegion}
          showsUserLocation
          showsMyLocationButton={false}
        >
          {coords && (
            <Marker
              coordinate={coords}
              title="You"
              pinColor={accent}
            />
          )}
          {homeLat !== undefined && homeLng !== undefined && (
            <>
              <Marker
                coordinate={{ latitude: homeLat, longitude: homeLng }}
                title="Home"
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

        {loading && (
          <View style={styles.loaderPill}>
            <ActivityIndicator color="#fff" size="small" />
            <Text style={styles.loaderText}>Finding your location…</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorPill}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.bottomControls}>
          <Pressable onPress={locateMe} style={styles.secondaryAction}>
            <Text style={styles.secondaryActionText}>🎯 My Location</Text>
          </Pressable>

          {coords && onSelectHome && (
            <Pressable
              onPress={() => onSelectHome(coords.latitude, coords.longitude)}
              style={[styles.primaryAction, { backgroundColor: accent }]}
            >
              <Text style={styles.primaryActionText}>🏠 Save as Home</Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0b0d12" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  title: { color: "#fff", fontSize: 18, fontWeight: "800" },
  subtitle: { color: "#9ca3af", fontSize: 12, marginTop: 2 },
  closeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#1f2430",
    borderRadius: 12,
  },
  closeBtnText: { color: "#fff", fontWeight: "700" },
  mapWrap: { flex: 1, position: "relative" },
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
    backgroundColor: "rgba(17,20,28,0.94)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  secondaryActionText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  primaryAction: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  primaryActionText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
