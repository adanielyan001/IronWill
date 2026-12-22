
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import MapView, { Circle, Marker, Polyline, Region } from "react-native-maps";
import * as Clipboard from "expo-clipboard";
import * as Location from "expo-location";
import { tr, type Lang } from "../../../lib/i18n";
import type { AppColors } from "../../../lib/theme";
import { estimateTravelMinutes, type RouteMode } from "../../../lib/routeEstimate";
import { getRoadRoute } from "../../../lib/routeDirections";
import {
  loadRoutePlan,
  saveRoutePlan,
  type RoutePlanCoordinate,
  type StoredRouteStop,
} from "../../../lib/routePlanStorage";

type Props = {
  homeLat?: number;
  homeLng?: number;
  homeRadius?: number;
  accent?: string;
  lang: Lang;
  colors: AppColors;
  onSelectHome?: (lat: number, lng: number) => Promise<boolean>;
  onClearHome: () => void;
  onOpenArchive: () => void;
  onClose: () => void;
};

type Coordinates = RoutePlanCoordinate;
type RouteStop = StoredRouteStop;
type RouteSuggestion = Coordinates & { title: string };
type RoadRouteSegment = { id: number; coordinates: Coordinates[] };

const ROUTE_MODE_OPTIONS = [
  { mode: "car", icon: "car-outline", label: "mapModeCar" },
  { mode: "bicycle", icon: "bicycle", label: "mapModeBicycle" },
  { mode: "motorcycle", icon: "speedometer-outline", label: "mapModeMotorcycle" },
  { mode: "walking", icon: "walk-outline", label: "mapModeWalking" },
] as const;

const toSpeedKmh = (metersPerSecond: number | null): number | null =>
  metersPerSecond != null && Number.isFinite(metersPerSecond) && metersPerSecond >= 0
    ? metersPerSecond * 3.6
    : null;

export function RouteMapScreen({
  homeLat,
  homeLng,
  homeRadius = 150,
  accent = "#ef4444",
  lang,
  colors,
  onSelectHome,
  onClearHome,
  onOpenArchive,
  onClose,
}: Props) {
  const mapRef = useRef<MapView | null>(null);
  const placeInputRef = useRef<React.ElementRef<typeof TextInput> | null>(null);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const active = useRef(true);
  const locating = useRef(false);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [actualSpeedKmh, setActualSpeedKmh] = useState<number | null>(null);
  const latestCoords = useRef<Coordinates | null>(null);
  const [homeCandidate, setHomeCandidate] = useState<{ latitude: number; longitude: number } | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [routeStops, setRouteStops] = useState<RouteStop[]>([]);
  const [routeOrigin, setRouteOrigin] = useState<Coordinates | null>(null);
  const [routePlanReady, setRoutePlanReady] = useState(false);
  const [roadRouteSegments, setRoadRouteSegments] = useState<RoadRouteSegment[]>([]);
  const [routingRoads, setRoutingRoads] = useState(false);
  const [roadRouteError, setRoadRouteError] = useState(false);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [searchingSuggestions, setSearchingSuggestions] = useState(false);
  const [routeSuggestions, setRouteSuggestions] = useState<RouteSuggestion[]>([]);
  const [routeSearchError, setRouteSearchError] = useState<string | null>(null);
  const [selectedRouteStopId, setSelectedRouteStopId] = useState<number | null>(null);
  const [selectedStopScreenPoint, setSelectedStopScreenPoint] = useState<{ x: number; y: number } | null>(null);
  const [selectedStopDetailsHeight, setSelectedStopDetailsHeight] = useState(0);
  const [copiedRouteStopId, setCopiedRouteStopId] = useState<number | null>(null);
  const [routeModePickerOpen, setRouteModePickerOpen] = useState(false);
  const [pendingRouteStopId, setPendingRouteStopId] = useState<number | null>(null);
  const nextRouteStopId = useRef(0);
  const roadRouteRequestId = useRef(0);
  const selectedStopPointRequestId = useRef(0);
  const suggestionRequestId = useRef(0);
  const suggestionCache = useRef(new Map<string, RouteSuggestion[]>());
  const hasSavedHome = homeLat != null && homeLng != null;

  const locateMe = async () => {
    if (locating.current) return;
    locating.current = true;
    setLoading(true);
    setError(null);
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
      latestCoords.current = next;
      setCoords(next);
      setActualSpeedKmh(toSpeedKmh(pos.coords.speed));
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
          setActualSpeedKmh(toSpeedKmh(location.coords.speed));
          const nextCoords = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          };
          latestCoords.current = nextCoords;
          setCoords(nextCoords);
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

  const appendRouteStop = (point: Coordinates, title: string, focus = true) => {
    if (!routePlanReady) return null;
    const stop: RouteStop = {
      ...point,
      id: ++nextRouteStopId.current,
      title,
      mode: null,
      dwellMinutes: null,
    };
    if (routeStops.length === 0) setRouteOrigin(latestCoords.current);
    setRouteStops(previous => [...previous, stop]);
    setSelectedRouteStopId(null);
    setSelectedStopScreenPoint(null);
    selectedStopPointRequestId.current += 1;
    setCopiedRouteStopId(null);
    setRouteModePickerOpen(false);
    setPendingRouteStopId(stop.id);
    setPlaceQuery("");
    setRouteSuggestions([]);
    setRouteSearchError(null);
    if (focus) {
      mapRef.current?.animateToRegion(
        {
          latitude: stop.latitude,
          longitude: stop.longitude,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        350
      );
    }
    return stop.id;
  };

  const addRouteStop = async () => {
    const query = placeQuery.trim();
    if (!routePlanReady || !query || searchingPlace || searchingSuggestions) return;
    if (routeSuggestions[0]) {
      appendRouteStop(routeSuggestions[0], routeSuggestions[0].title);
      return;
    }

    setSearchingPlace(true);
    setRouteSearchError(null);
    try {
      const results = await Location.geocodeAsync(query);
      const result = results[0];
      if (!result) {
        setRouteSearchError(tr(lang, "mapRouteNoResult"));
        return;
      }

      let title = query;
      try {
        const [address] = await Location.reverseGeocodeAsync(result);
        title =
          address?.formattedAddress ||
          [
            address?.name,
            [address?.streetNumber, address?.street].filter(Boolean).join(" "),
            address?.district,
            address?.city,
            address?.region,
            address?.country,
          ]
            .filter(Boolean)
            .join(", ") ||
          query;
      } catch (addressError) {
        console.warn("Could not resolve a route stop address:", addressError);
      }
      appendRouteStop(result, title);
    } catch (searchError) {
      console.warn("Could not search for a route stop:", searchError);
      setRouteSearchError(tr(lang, "mapRouteSearchError"));
    } finally {
      setSearchingPlace(false);
    }
  };

  const addMapRouteStop = (point: Coordinates) => {
    if (!routePlanReady) return;
    const fallbackTitle = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
    const stopId = appendRouteStop(point, fallbackTitle, false);
    if (stopId == null) return;
    void Location.reverseGeocodeAsync(point)
      .then(([address]) => {
        if (!address || !active.current) return;
        const title =
          address.formattedAddress ||
          [
            address.name,
            [address.streetNumber, address.street].filter(Boolean).join(" "),
            address.district,
            address.city,
            address.region,
            address.country,
          ]
            .filter(Boolean)
            .join(", ") ||
          fallbackTitle;
        if (title === fallbackTitle) return;
        setRouteStops(previous => previous.map(stop =>
          stop.id === stopId ? { ...stop, title } : stop
        ));
      })
      .catch(addressError => {
        console.warn("Could not resolve a tapped map stop address:", addressError);
      });
  };

  const selectedRouteStop = routeStops.find(stop => stop.id === selectedRouteStopId);
  const selectedRouteStopIndex = selectedRouteStop
    ? routeStops.findIndex(stop => stop.id === selectedRouteStop.id)
    : -1;
  const pendingRouteStop = routeStops.find(stop => stop.id === pendingRouteStopId);
  const getTravelMinutesForStop = (stops: RouteStop[], index: number) => {
    const stop = stops[index];
    const origin = index === 0 ? coords : stops[index - 1];
    if (!stop || !origin || !stop.mode) return null;
    return estimateTravelMinutes(origin, stop, stop.mode, actualSpeedKmh);
  };
  const selectRouteStopMode = (stopId: number, mode: RouteMode) => {
    setRouteStops(previous => previous.map(stop =>
      stop.id === stopId ? { ...stop, mode } : stop
    ));
    setPendingRouteStopId(current => current === stopId ? null : current);
    setRouteModePickerOpen(false);
  };
  const updateRouteStopDwell = (stopId: number, value: string) => {
    const digits = value.replace(/\D/g, "");
    const dwellMinutes = digits === "" ? null : Number(digits);
    if (dwellMinutes !== null && !Number.isSafeInteger(dwellMinutes)) return;
    setRouteStops(previous => previous.map(stop =>
      stop.id === stopId ? { ...stop, dwellMinutes } : stop
    ));
  };
  const updateSelectedStopScreenPoint = (stop: RouteStop) => {
    const map = mapRef.current;
    if (!map) return;
    const requestId = ++selectedStopPointRequestId.current;
    void map.pointForCoordinate({
      latitude: stop.latitude,
      longitude: stop.longitude,
    }).then(point => {
      if (requestId === selectedStopPointRequestId.current) {
        setSelectedStopScreenPoint(point);
      }
    }).catch(positionError => {
      if (requestId === selectedStopPointRequestId.current) {
        console.warn("Could not position the selected route stop details:", positionError);
        setSelectedStopScreenPoint(null);
      }
    });
  };
  const selectRouteStop = (stop: RouteStop) => {
    setSelectedRouteStopId(stop.id);
    setSelectedStopScreenPoint(null);
    updateSelectedStopScreenPoint(stop);
    setCopiedRouteStopId(null);
    setPendingRouteStopId(null);
    setRouteModePickerOpen(false);
  };
  const handleMapPress = async (
    coordinate: Coordinates,
    position: { x: number; y: number },
    markerPress = false
  ) => {
    if (!routePlanReady) return;
    if (markerPress) {
      if (searchOpen) closeRouteSearch();
      return;
    }

    const map = mapRef.current;
    if (map && routeStops.length > 0) {
      try {
        const stopPoints = await Promise.all(
          routeStops.map(stop => map.pointForCoordinate({
            latitude: stop.latitude,
            longitude: stop.longitude,
          }))
        );
        let nearestIndex = -1;
        let nearestDistance = Infinity;
        stopPoints.forEach((point, index) => {
          const distance = Math.hypot(point.x - position.x, point.y - position.y);
          if (distance < nearestDistance) {
            nearestIndex = index;
            nearestDistance = distance;
          }
        });
        if (nearestIndex >= 0 && nearestDistance <= 56) {
          if (searchOpen) closeRouteSearch();
          selectRouteStop(routeStops[nearestIndex]);
          return;
        }
      } catch (positionError) {
        console.warn("Could not detect a nearby route stop:", positionError);
      }
    }

    if (searchOpen) closeRouteSearch();
    addMapRouteStop(coordinate);
  };
  const selectedRouteStopTravelMinutes = selectedRouteStopIndex >= 0
    ? getTravelMinutesForStop(routeStops, selectedRouteStopIndex)
    : null;
  const selectedRouteModeOption = selectedRouteStop?.mode
    ? ROUTE_MODE_OPTIONS.find(option => option.mode === selectedRouteStop.mode)
    : undefined;

  const copyRouteStopCoordinates = async (stop: RouteStop) => {
    try {
      await Clipboard.setStringAsync(`${stop.latitude.toFixed(5)}, ${stop.longitude.toFixed(5)}`);
      setCopiedRouteStopId(stop.id);
    } catch (copyError) {
      console.warn("Could not copy route stop coordinates:", copyError);
      setError(tr(lang, "mapCopyCoordinatesError"));
    }
  };
  const closeRouteSearch = () => {
    setSearchOpen(false);
    setPlaceQuery("");
    setRouteSuggestions([]);
    setRouteSearchError(null);
    Keyboard.dismiss();
  };

  const closeMap = async () => {
    if (!routePlanReady) return;
    try {
      await saveRoutePlan({ origin: routeOrigin, stops: routeStops });
      onClose();
    } catch (storageError) {
      console.error("Could not persist the route before closing the map:", storageError);
      setError(tr(lang, "mapRouteStorageError"));
    }
  };
  const roadRouteLegs = routeStops.flatMap((stop, index) => {
    const from = index === 0 ? routeOrigin : routeStops[index - 1];
    if (!from || !stop.mode) return [];
    return [{ id: stop.id, from, to: stop, mode: stop.mode }];
  });
  const roadRouteKey = JSON.stringify(roadRouteLegs.map(({ id, from, to, mode }) => [
    id,
    mode,
    from.latitude,
    from.longitude,
    to.latitude,
    to.longitude,
  ]));

  useEffect(() => {
    if (searchOpen) {
      placeInputRef.current?.focus();
    } else {
      placeInputRef.current?.blur();
    }
  }, [searchOpen]);

  useEffect(() => {
    const query = placeQuery.trim().replace(/\s+/g, " ");
    const cacheKey = query.toLocaleLowerCase();
    if (!searchOpen || query.length < 2) {
      suggestionRequestId.current += 1;
      setRouteSuggestions([]);
      setSearchingSuggestions(false);
      return;
    }

    const cachedSuggestions = suggestionCache.current.get(cacheKey);
    if (cachedSuggestions) {
      setRouteSuggestions(cachedSuggestions);
      setSearchingSuggestions(false);
      return;
    }

    const requestId = ++suggestionRequestId.current;
    const timeout = setTimeout(() => {
      void (async () => {
        setSearchingSuggestions(true);
        setRouteSearchError(null);
        try {
          const results = await Location.geocodeAsync(query);
          const suggestions = await Promise.all(
            results.slice(0, 5).map(async result => {
              if (requestId !== suggestionRequestId.current) return null;
              let title = query;
              try {
                const [address] = await Location.reverseGeocodeAsync(result);
                title =
                  address?.formattedAddress ||
                  [
                    address?.name,
                    [address?.streetNumber, address?.street].filter(Boolean).join(" "),
                    address?.district,
                    address?.city,
                    address?.region,
                    address?.country,
                  ]
                    .filter(Boolean)
                    .join(", ") ||
                  query;
              } catch (addressError) {
                console.warn("Could not resolve a route suggestion address:", addressError);
              }
              return { ...result, title };
            })
          );
          if (requestId === suggestionRequestId.current) {
            const uniqueSuggestions = suggestions.filter(
              (suggestion, index, all): suggestion is RouteSuggestion =>
                suggestion != null &&
                all.findIndex(item =>
                  item?.latitude === suggestion.latitude &&
                  item.longitude === suggestion.longitude
                ) === index
            );
            const queryWords = cacheKey.split(" ");
            const relevance = (title: string) => {
              const normalizedTitle = title.toLocaleLowerCase();
              return queryWords.reduce(
                (score, word) => score + (normalizedTitle.includes(word) ? 1 : 0),
                normalizedTitle.startsWith(cacheKey) ? 2 : 0
              );
            };
            uniqueSuggestions.sort((first, second) =>
              relevance(second.title) - relevance(first.title)
            );
            suggestionCache.current.set(cacheKey, uniqueSuggestions);
            if (suggestionCache.current.size > 24) {
              const oldestKey = suggestionCache.current.keys().next().value;
              if (oldestKey) suggestionCache.current.delete(oldestKey);
            }
            setRouteSuggestions(uniqueSuggestions);
          }
        } catch (searchError) {
          if (requestId === suggestionRequestId.current) {
            console.warn("Could not load route search suggestions:", searchError);
            setRouteSuggestions([]);
            setRouteSearchError(tr(lang, "mapRouteSearchError"));
          }
        } finally {
          if (requestId === suggestionRequestId.current) {
            setSearchingSuggestions(false);
          }
        }
      })();
    }, 350);

    return () => {
      clearTimeout(timeout);
      suggestionRequestId.current += 1;
    };
  }, [lang, placeQuery, searchOpen]);

  useEffect(() => {
    active.current = true;
    void locateMe();
    return () => {
      active.current = false;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadRoutePlan().then(plan => {
      if (cancelled) return;
      setRouteOrigin(plan.origin);
      setRouteStops(plan.stops);
      nextRouteStopId.current = plan.stops.reduce(
        (maximum, stop) => Math.max(maximum, stop.id),
        0
      );
    }).catch(storageError => {
      console.error("Could not restore the saved route:", storageError);
      if (!cancelled) setError(tr(lang, "mapRouteStorageError"));
    }).finally(() => {
      if (!cancelled) setRoutePlanReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!routePlanReady) return;
    void saveRoutePlan({ origin: routeOrigin, stops: routeStops }).catch(storageError => {
      console.error("Could not persist the route plan:", storageError);
      if (active.current) setError(tr(lang, "mapRouteStorageError"));
    });
  }, [lang, routeOrigin, routePlanReady, routeStops]);

  useEffect(() => {
    const requestId = ++roadRouteRequestId.current;
    if (roadRouteLegs.length === 0) {
      setRoadRouteSegments([]);
      setRoutingRoads(false);
      setRoadRouteError(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setRoadRouteSegments([]);
    setRoutingRoads(true);
    setRoadRouteError(false);
    const timeout = setTimeout(() => controller.abort(), 15000);
    const debounce = setTimeout(() => {
      void Promise.all(roadRouteLegs.map(async leg => {
        try {
          return {
            id: leg.id,
            coordinates: await getRoadRoute(leg.from, leg.to, leg.mode, controller.signal),
            failed: false,
          };
        } catch (routeError) {
          if (!cancelled) {
            console.warn(`Could not route stop ${leg.id} along roads:`, routeError);
          }
          return { id: leg.id, coordinates: null, failed: true };
        }
      })).then(results => {
        if (cancelled || requestId !== roadRouteRequestId.current) return;
        setRoadRouteSegments(results.flatMap(result =>
          result.coordinates ? [{ id: result.id, coordinates: result.coordinates }] : []
        ));
        setRoadRouteError(results.some(result => result.failed));
        setRoutingRoads(false);
        clearTimeout(timeout);
      });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(debounce);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [roadRouteKey]);

  const initialRegion: Region | undefined = coords ? {
    latitude: coords.latitude,
    longitude: coords.longitude,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  } : undefined;
  const styles = makeStyles(colors, accent);
  const renderDwellDurationField = (stop: RouteStop) => (
    <View style={styles.dwellDurationRow}>
      <Text style={styles.dwellDurationLabel}>
        {tr(lang, "mapDwellDuration")}
      </Text>
      <View style={styles.dwellDurationInputWrap}>
        <TextInput
          accessibilityLabel={tr(lang, "mapDwellDuration")}
          keyboardType="number-pad"
          onChangeText={value => updateRouteStopDwell(stop.id, value)}
          onSubmitEditing={() => Keyboard.dismiss()}
          placeholder={tr(lang, "mapDwellDurationPlaceholder")}
          placeholderTextColor="rgba(255,255,255,0.5)"
          returnKeyType="done"
          style={styles.dwellDurationInput}
          value={stop.dwellMinutes?.toString() ?? ""}
        />
        <Text style={styles.dwellDurationUnit}>{tr(lang, "minutes")}</Text>
      </View>
    </View>
  );
  const routeModePrompt = pendingRouteStop && (
    <View style={styles.routeModePrompt}>
      <Text style={styles.modeHeading}>{tr(lang, "mapDefaultMode")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.routeModeOptions}>
          {ROUTE_MODE_OPTIONS.map(option => (
            <Pressable
              key={option.mode}
              accessibilityRole="button"
              accessibilityLabel={tr(lang, option.label)}
              onPress={() => selectRouteStopMode(pendingRouteStop.id, option.mode)}
              style={styles.routeModeButton}
            >
              <Ionicons name={option.icon} size={15} color="#fff" />
              <Text style={styles.routeModeButtonText}>{tr(lang, option.label)}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {renderDwellDurationField(pendingRouteStop)}
    </View>
  );
  const getRouteStopDetailsPosition = () => {
    if (!selectedStopScreenPoint) {
      return { left: 16, right: 76, bottom: insets.bottom + 76 };
    }

    const width = Math.min(300, screenWidth - 24);
    const left = Math.max(
      12,
      Math.min(selectedStopScreenPoint.x - width / 2, screenWidth - width - 12)
    );
    const minimumTop = insets.top + 58;
    const detailsHeight = selectedStopDetailsHeight || 170;
    const maximumTop = Math.max(
      minimumTop,
      screenHeight - insets.bottom - detailsHeight - 12
    );
    const top = Math.max(
      minimumTop,
      Math.min(selectedStopScreenPoint.y - detailsHeight - 12, maximumTop)
    );

    return { left, top, width };
  };

  return (
    <SafeAreaView style={styles.root} edges={[]}>
      <View style={styles.mapWrap}>
        {initialRegion ? (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            appleLogoInsets={{ top: insets.top + 2, right: 0, bottom: 0, left: 2 }}
            legalLabelInsets={{ top: insets.top + 2, right: 0, bottom: 0, left: 40 }}
            showsUserLocation
            showsMyLocationButton={false}
            onPress={({ nativeEvent }) => {
              void handleMapPress(
                nativeEvent.coordinate,
                nativeEvent.position,
                nativeEvent.action === "marker-press"
              );
            }}
            onMarkerPress={({ nativeEvent }) => {
              const stop = routeStops.find(item => `route-stop-${item.id}` === nativeEvent.id);
              if (!stop) return;
              selectRouteStop(stop);
              if (searchOpen) closeRouteSearch();
            }}
            onRegionChangeComplete={() => {
              if (selectedRouteStop) updateSelectedStopScreenPoint(selectedRouteStop);
            }}
            onLongPress={({ nativeEvent }) => {
              setHomeCandidate(nativeEvent.coordinate);
            }}
          >
            {hasSavedHome && (
            <>
              <Marker
                coordinate={{ latitude: homeLat, longitude: homeLng }}
                title={tr(lang, "homeLocation")}
                tracksViewChanges={false}
              />
              <Circle
                center={{ latitude: homeLat, longitude: homeLng }}
                radius={homeRadius}
                strokeColor={accent}
                fillColor="rgba(239,68,68,0.16)"
              />
            </>
            )}
            {roadRouteSegments.map(segment => (
              <Polyline
                key={`road-route-${segment.id}`}
                coordinates={segment.coordinates}
                strokeColor={accent}
                strokeWidth={4}
              />
            ))}
            {routeStops.map((stop, index) => {
              const travelMinutes = getTravelMinutesForStop(routeStops, index);
              const modeOption = stop.mode
                ? ROUTE_MODE_OPTIONS.find(option => option.mode === stop.mode)
                : undefined;
              return (
                <Marker
                  key={stop.id}
                  identifier={`route-stop-${stop.id}`}
                  coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
                  onPress={() => selectRouteStop(stop)}
                  anchor={{ x: 0.5, y: 1 }}
                  tracksViewChanges
                >
                   <View style={styles.routeStopMarkerHitArea}>
                     <View style={styles.routeStopMarkerStack}>
                       {(travelMinutes != null || modeOption) && (
                         <View style={styles.routeEtaBubble}>
                           {modeOption && (
                             <Ionicons name={modeOption.icon} size={13} color="#fff" />
                           )}
                           {travelMinutes != null && (
                             <Text style={styles.routeEtaText}>
                               ≈ {travelMinutes} {tr(lang, "minutes")}
                             </Text>
                           )}
                         </View>
                       )}
                       <View style={[styles.routeStopMarker, { backgroundColor: accent }]}>
                         <Text style={styles.routeStopNumber}>{index + 1}</Text>
                      </View>
                    </View>
                  </View>
                </Marker>
              );
            })}
            {homeCandidate && (
              <Marker
                coordinate={homeCandidate}
                title={tr(lang, "mapHomeSelected")}
                pinColor={accent}
                tracksViewChanges={false}
              />
            )}
          </MapView>
        ) : (
          <View style={styles.emptyMap}>
            <Text style={styles.emptyText}>{tr(lang, "mapUnavailable")}</Text>
          </View>
        )}

        {searchOpen && (
          <>
            <View style={[styles.routeSearch, { top: insets.top + 12 }]}>
              <View style={styles.routeSearchRow}>
                <TextInput
                  ref={placeInputRef}
                  accessibilityLabel={tr(lang, "mapRouteSearch")}
                  value={placeQuery}
                  onChangeText={value => {
                    setPlaceQuery(value);
                    setRouteSuggestions([]);
                    setRouteSearchError(null);
                  }}
                  onSubmitEditing={() => void addRouteStop()}
                  placeholder={tr(lang, "mapRouteSearch")}
                  placeholderTextColor={colors.muted}
                  returnKeyType="search"
                  autoCapitalize="words"
                  autoCorrect={false}
                  style={styles.routeSearchInput}
                />
              </View>
            </View>
            <View style={[styles.routeSearchResults, { top: insets.top + 58 }]}>
              {!!routeSearchError && (
                <Text style={styles.routeSearchError}>{routeSearchError}</Text>
              )}
              {routeSuggestions.length > 0 && (
                <View style={styles.routeSuggestions}>
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                    style={{ maxHeight: 180 }}
                  >
                    {routeSuggestions.map(suggestion => (
                      <Pressable
                        key={`${suggestion.latitude}-${suggestion.longitude}`}
                        accessibilityRole="button"
                        onPress={() => appendRouteStop(suggestion, suggestion.title)}
                        style={styles.routeSuggestion}
                      >
                        <Ionicons name="location-outline" size={17} color={accent} />
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={styles.routeSuggestionTitle}>
                            {suggestion.title}
                          </Text>
                          <Text style={styles.routeSuggestionCoordinates}>
                            {suggestion.latitude.toFixed(4)}, {suggestion.longitude.toFixed(4)}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
              {placeQuery.trim().length >= 2 &&
                !searchingSuggestions &&
                routeSuggestions.length === 0 &&
                !routeSearchError && (
                  <Text style={styles.routeSearchError}>
                    {tr(lang, "mapRouteNoResult")}
                  </Text>
                )}
              {routeModePrompt}
            </View>
          </>
        )}
        {!searchOpen && routeModePrompt && (
          <View style={[styles.routeModePromptFloating, { top: insets.top + 62 }]}>
            {routeModePrompt}
          </View>
        )}

        {(loading || !routePlanReady) && (
          <View style={[styles.loaderPill, { top: insets.top + 14 }]}>
            <ActivityIndicator color="#fff" size="small" />
            <Text style={styles.loaderText}>
              {tr(lang, loading ? "mapFinding" : "mapRouteRestoring")}
            </Text>
          </View>
        )}

        {error && (
          <View style={[styles.errorPill, { top: insets.top + 14 }]}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr(lang, "mapClose")}
          hitSlop={8}
          onPress={() => void closeMap()}
          style={[styles.closeIcon, { top: insets.top + 12 }]}
        >
          <Ionicons name="close" size={23} color={colors.text} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr(lang, searchOpen ? "mapHideSearch" : "mapOpenSearch")}
          accessibilityState={{ expanded: searchOpen }}
          hitSlop={8}
          onPress={() => {
            if (searchOpen) {
              closeRouteSearch();
            } else {
              setSearchOpen(true);
            }
          }}
          style={[
            styles.searchToggle,
            searchOpen && styles.searchToggleExpanded,
            { top: insets.top + 12 },
          ]}
        >
          <Ionicons name="search" size={21} color="#fff" />
        </Pressable>

        {selectedRouteStop && (
          <View
            onLayout={({ nativeEvent }) => {
              const height = nativeEvent.layout.height;
              setSelectedStopDetailsHeight(current => current === height ? current : height);
            }}
            style={[styles.routeStopDetails, getRouteStopDetailsPosition()]}
          >
            <View style={styles.routeStopDetailsHeader}>
              <View style={styles.routeStopDetailsCopy}>
                <Text numberOfLines={2} style={styles.routeStopDetailsTitle}>
                  {selectedRouteStopIndex + 1}. {selectedRouteStop.title}
                </Text>
                <View style={styles.routeStopCoordinatesRow}>
                  <Text style={styles.routeStopDetailsCoordinates}>
                    {selectedRouteStop.latitude.toFixed(5)}, {selectedRouteStop.longitude.toFixed(5)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tr(lang, copiedRouteStopId === selectedRouteStop.id
                      ? "mapCoordinatesCopied"
                      : "mapCopyCoordinates")}
                    onPress={() => void copyRouteStopCoordinates(selectedRouteStop)}
                    hitSlop={8}
                    style={styles.copyCoordinatesButton}
                  >
                    <Ionicons
                      name={copiedRouteStopId === selectedRouteStop.id
                        ? "checkmark-circle-outline"
                        : "copy-outline"}
                      size={17}
                      color={accent}
                    />
                  </Pressable>
                </View>
                {selectedRouteStopTravelMinutes != null && (
                  <Text style={styles.routeStopDetailsTime}>
                    ≈ {selectedRouteStopTravelMinutes} {tr(lang, "minutes")}
                  </Text>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr(lang, "mapRemoveRouteStop")}
                onPress={() => {
                  setRouteStops(previous => previous.filter(stop => stop.id !== selectedRouteStop.id));
                  if (routeStops.length === 1) setRouteOrigin(null);
                  if (pendingRouteStopId === selectedRouteStop.id) setPendingRouteStopId(null);
                  setSelectedRouteStopId(null);
                  setSelectedStopScreenPoint(null);
                  selectedStopPointRequestId.current += 1;
                  setCopiedRouteStopId(null);
                  setRouteModePickerOpen(false);
                }}
                style={styles.routeStopRemoveButton}
              >
                <Ionicons name="trash-outline" size={17} color="#fff" />
              </Pressable>
            </View>
            <View style={styles.routeStopModeRow}>
              <View style={styles.routeStopModeCurrent}>
                {selectedRouteModeOption && (
                  <Ionicons name={selectedRouteModeOption.icon} size={16} color="#fff" />
                )}
                <Text style={styles.routeStopModeText}>
                  {selectedRouteModeOption
                    ? `${tr(lang, "mapTravelMode")}: ${tr(lang, selectedRouteModeOption.label)}`
                    : tr(lang, "mapChooseMode")}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr(lang, selectedRouteModeOption
                  ? "mapChangeMode"
                  : "mapChooseMode")}
                accessibilityState={{ expanded: routeModePickerOpen }}
                onPress={() => setRouteModePickerOpen(value => !value)}
                style={styles.routeChangeModeButton}
              >
                <Ionicons name="create-outline" size={15} color="#fff" />
                <Text style={styles.routeChangeModeText}>
                  {tr(lang, selectedRouteModeOption ? "mapChangeMode" : "mapChooseMode")}
                </Text>
              </Pressable>
            </View>
            {routeModePickerOpen && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.routeModeOptions}>
                  {ROUTE_MODE_OPTIONS.map(option => {
                    const selected = selectedRouteStop.mode === option.mode;
                    return (
                      <Pressable
                        key={option.mode}
                        accessibilityRole="button"
                        accessibilityLabel={tr(lang, option.label)}
                        accessibilityState={{ selected }}
                        onPress={() => selectRouteStopMode(selectedRouteStop.id, option.mode)}
                        style={[
                          styles.routeModeButton,
                          selected && { backgroundColor: accent, borderColor: accent },
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={15}
                          color={selected ? colors.onAccent : "#fff"}
                        />
                        <Text style={styles.routeModeButtonText}>{tr(lang, option.label)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}
            {renderDwellDurationField(selectedRouteStop)}
          </View>
        )}

        {initialRegion && !selectedRouteStop && (
          <View pointerEvents="none" style={[styles.homeHint, { bottom: insets.bottom + 86 }]}>
            <Text style={styles.homeHintText}>{tr(lang, "mapSelectHomeHint")}</Text>
          </View>
        )}

        {(routingRoads || roadRouteError) && (
          <View style={[styles.routeNetworkStatus, { bottom: insets.bottom + 132 }]}>
            {routingRoads ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="alert-circle-outline" size={17} color="#fff" />
            )}
            <Text style={styles.routeNetworkStatusText}>
              {tr(lang, routingRoads ? "mapRouteDirectionsLoading" : "mapRouteDirectionsError")}
            </Text>
          </View>
        )}
        {roadRouteSegments.length > 0 && (
          <View pointerEvents="none" style={[styles.routeAttribution, { bottom: insets.bottom + 18 }]}>
            <Text style={styles.routeAttributionText}>© OpenStreetMap contributors</Text>
          </View>
        )}

        <View style={[styles.bottomControls, { bottom: insets.bottom + 20 }]}>
          {routeStops.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr(lang, "mapClearRoute")}
              onPress={() => {
                setRouteStops([]);
                setRouteOrigin(null);
                setSelectedRouteStopId(null);
                setSelectedStopScreenPoint(null);
                selectedStopPointRequestId.current += 1;
                setCopiedRouteStopId(null);
                setRouteModePickerOpen(false);
                setPendingRouteStopId(null);
              }}
              style={styles.iconAction}
            >
              <Ionicons name="trash-outline" size={20} color={colors.text} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "mapArchive")}
            onPress={onOpenArchive}
            style={styles.iconAction}
          >
            <Ionicons name="archive-outline" size={21} color={colors.text} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, homeCandidate
              ? "mapSaveSelectedHome"
              : hasSavedHome ? "mapRemoveHome" : "mapSaveAsHome")}
            disabled={(!!homeCandidate && !onSelectHome) || (!homeCandidate && !hasSavedHome && !coords)}
            onPress={async () => {
              if (homeCandidate && onSelectHome) {
                const saved = await onSelectHome(homeCandidate.latitude, homeCandidate.longitude);
                if (saved) setHomeCandidate(null);
              } else if (hasSavedHome) {
                onClearHome();
              } else if (latestCoords.current && onSelectHome) {
                await onSelectHome(
                  latestCoords.current.latitude,
                  latestCoords.current.longitude
                );
              }
            }}
            style={[
              styles.iconAction,
              {
                backgroundColor: hasSavedHome ? accent : "#000",
                borderColor: hasSavedHome ? accent : "#000",
              },
            ]}
          >
            <Ionicons
              name="home-outline"
              size={21}
              color="#fff"
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr(lang, "mapMyLocation")}
            onPress={() => void locateMe()}
            style={[styles.iconAction, styles.currentLocationButton]}
          >
            <Ionicons name="locate-outline" size={22} color="#fff" />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: AppColors, accent: string) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  routeSearch: {
    position: "absolute",
    left: 16,
    right: 108,
    zIndex: 2,
  },
  routeSearchResults: {
    position: "absolute",
    left: 16,
    right: 108,
    zIndex: 2,
  },
  routeSearchRow: {
    height: 42,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 0,
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: colors.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  routeSearchInput: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 0,
    color: colors.text,
    fontSize: 15,
  },
  routeSearchError: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    overflow: "hidden",
    borderRadius: 10,
    color: "#fff",
    backgroundColor: "rgba(185,28,28,0.92)",
    fontSize: 12,
  },
  routeSuggestions: {
    marginTop: 6,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    backgroundColor: colors.card,
    elevation: 4,
  },
  routeSuggestion: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  routeSuggestionTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  routeSuggestionCoordinates: { color: colors.muted, fontSize: 10, marginTop: 2 },
  routeModePrompt: {
    marginTop: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(15,18,25,0.82)",
  },
  routeModePromptFloating: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 2,
  },
  modeHeading: { color: "rgba(255,255,255,0.78)", fontSize: 10, fontWeight: "700" },
  routeModeOptions: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6 },
  routeModeButton: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  routeModeButtonText: { color: "#fff", fontSize: 9, fontWeight: "700" },
  routeStopMarkerHitArea: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  routeStopMarkerStack: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  routeEtaBubble: {
    position: "absolute",
    bottom: 34,
    alignSelf: "center",
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(15,18,25,0.9)",
  },
  routeEtaText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  routeStopMarker: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  routeStopNumber: { color: "#fff", fontSize: 12, fontWeight: "900" },
  routeStopDetails: {
    position: "absolute",
    zIndex: 4,
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 14,
    backgroundColor: "rgba(15,18,25,0.94)",
    elevation: 5,
  },
  routeStopDetailsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  routeStopDetailsCopy: { flex: 1 },
  routeStopDetailsTitle: { color: "#fff", fontSize: 13, fontWeight: "700" },
  routeStopDetailsCoordinates: { color: "rgba(255,255,255,0.72)", fontSize: 10 },
  routeStopCoordinatesRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  copyCoordinatesButton: { padding: 2 },
  routeStopDetailsTime: { color: "#fff", fontSize: 11, fontWeight: "700", marginTop: 3 },
  routeStopModeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  routeStopModeCurrent: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  routeStopModeText: { flexShrink: 1, color: "#fff", fontSize: 11, fontWeight: "600" },
  dwellDurationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  dwellDurationLabel: { flex: 1, color: "rgba(255,255,255,0.82)", fontSize: 11, fontWeight: "600" },
  dwellDurationInputWrap: {
    minWidth: 105,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  dwellDurationInput: {
    minWidth: 34,
    paddingVertical: 5,
    color: "#fff",
    textAlign: "right",
    fontSize: 12,
  },
  dwellDurationUnit: { color: "rgba(255,255,255,0.72)", fontSize: 10 },
  routeChangeModeButton: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  routeChangeModeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  routeStopRemoveButton: {
    width: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#b91c1c",
  },
  closeIcon: {
    position: "absolute",
    top: 12,
    right: 16,
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 21,
  },
  searchToggle: {
    position: "absolute",
    right: 66,
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    borderRadius: 21,
  },
  searchToggleExpanded: {
    borderLeftWidth: 0,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
  },
  homeHint: {
    position: "absolute",
    left: 16,
    right: 76,
    bottom: 86,
    backgroundColor: "rgba(15,18,25,0.78)",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  homeHintText: { color: "#fff", fontSize: 11, lineHeight: 15 },
  routeNetworkStatus: {
    position: "absolute",
    left: 16,
    right: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "rgba(15,18,25,0.9)",
    zIndex: 4,
  },
  routeNetworkStatusText: { flex: 1, color: "#fff", fontSize: 11, lineHeight: 15 },
  routeAttribution: {
    position: "absolute",
    left: 16,
    right: 76,
    alignItems: "flex-start",
    zIndex: 2,
  },
  routeAttributionText: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "rgba(15,18,25,0.72)",
    color: "rgba(255,255,255,0.8)",
    fontSize: 9,
  },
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
    right: 16,
    bottom: 20,
    flexDirection: "column",
    gap: 10,
    alignItems: "center",
  },
  iconAction: {
    width: 48,
    height: 48,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  currentLocationButton: { backgroundColor: "#000" },
});
