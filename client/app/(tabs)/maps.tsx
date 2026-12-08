import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Keyboard,
    Linking,
    Pressable,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Church } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import SearchBar from "@/components/maps/SearchBar";
import { ChurchCard } from "@/components/maps/ChurchCard";
import { supabase } from "@/supabase";
import { toastError } from "@/components/GlobalFunctions";

// New York City until the user's location is known.
const DEFAULT_REGION: Region = { latitude: 40.73061, longitude: -73.935242, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const CLOSE_ZOOM = { latitudeDelta: 0.01, longitudeDelta: 0.01 };
// Beyond this span there are too many churches to show at once.
const MAX_LATITUDE_DELTA = 0.6;
const MAX_CARDS = 30;

type Coordinates = { latitude: number; longitude: number };

function distanceSquared(church: Church, from: Coordinates) {
    const dLat = church.lat - from.latitude;
    const dLng = (church.lng - from.longitude) * Math.cos((from.latitude * Math.PI) / 180);
    return dLat * dLat + dLng * dLng;
}

export default function Maps() {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const mapRef = useRef<MapView>(null);
    const listRef = useRef<FlatList<Church>>(null);
    const [churches, setChurches] = useState<Church[]>([]);
    const [center, setCenter] = useState<Coordinates>(DEFAULT_REGION);
    const [tooFarOut, setTooFarOut] = useState(false);
    const [loadingChurches, setLoadingChurches] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [searchResults, setSearchResults] = useState<Church[]>([]);
    const fetchId = useRef(0);

    const cardWidth = width * 0.78;
    const cardGap = 12;

    const goToUserLocation = useCallback(async (askPermission: boolean) => {
        let { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted" && askPermission) status = (await Location.requestForegroundPermissionsAsync()).status;
        if (status !== "granted") {
            if (askPermission)
                toastError("Location is off. You can turn it on for Fishers of Men in Settings.");
            return;
        }
        const position = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({}));
        mapRef.current?.animateToRegion({ ...position.coords, latitudeDelta: 0.04, longitudeDelta: 0.04 }, 800);
    }, []);

    const loadChurches = useCallback(async (region: Region) => {
        setCenter(region);
        if (region.latitudeDelta > MAX_LATITUDE_DELTA) {
            setTooFarOut(true);
            return;
        }
        setTooFarOut(false);
        setLoadingChurches(true);
        const id = ++fetchId.current;
        const { data, error } = await supabase
            .from("churches")
            .select("*")
            .gte("lat", region.latitude - region.latitudeDelta / 2)
            .lte("lat", region.latitude + region.latitudeDelta / 2)
            .gte("lng", region.longitude - region.longitudeDelta / 2)
            .lte("lng", region.longitude + region.longitudeDelta / 2)
            .limit(300);
        // Ignore responses that arrive after a newer pan.
        if (id !== fetchId.current) return;
        setLoadingChurches(false);
        if (error) return toastError("Couldn't load churches. Check your connection.");
        setChurches(data as Church[]);
    }, []);

    // Markers for everything in view; cards for the closest ones.
    const nearest = useMemo(
        () => [...churches].sort((a, b) => distanceSquared(a, center) - distanceSquared(b, center)).slice(0, MAX_CARDS),
        [churches, center]
    );

    useEffect(() => {
        const index = nearest.findIndex((church) => church.id === selectedId);
        if (index >= 0) listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    }, [selectedId, nearest]);

    useEffect(() => {
        const query = search.trim();
        if (!query) {
            setSearchResults([]);
            return;
        }
        const timeout = setTimeout(async () => {
            const { data, error } = await supabase
                .from("churches")
                .select("*")
                .or(`name.ilike.%${query.replace(/[%,()]/g, "")}%,formatted_address.ilike.%${query.replace(/[%,()]/g, "")}%`)
                .limit(20);
            if (error) return toastError("Search failed. Please try again.");
            setSearchResults(
                (data as Church[]).sort((a, b) => distanceSquared(a, center) - distanceSquared(b, center))
            );
        }, 250);
        return () => clearTimeout(timeout);
    }, [search]);

    const focusChurch = (church: Church) => {
        Keyboard.dismiss();
        setSearch("");
        setSelectedId(church.id);
        mapRef.current?.animateToRegion({ latitude: church.lat, longitude: church.lng, ...CLOSE_ZOOM }, 800);
    };

    const openChurch = (church: Church) => router.push({ pathname: "/church/[id]", params: { id: church.id } });

    return (
        <View style={{ flex: 1, backgroundColor: colorSet.primary1 }}>
            <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                initialRegion={DEFAULT_REGION}
                onRegionChangeComplete={loadChurches}
                onMapReady={() => {
                    loadChurches(DEFAULT_REGION);
                    goToUserLocation(true);
                }}
                userInterfaceStyle="dark"
                showsUserLocation
                showsMyLocationButton={false}
                showsCompass={false}
                showsPointsOfInterests={false}
                onPress={() => Keyboard.dismiss()}
            >
                {churches.map((church) => (
                    <Marker
                        key={`${church.id}-${church.id === selectedId}`}
                        coordinate={{ latitude: church.lat, longitude: church.lng }}
                        title={church.name}
                        description={church.formatted_address ?? undefined}
                        pinColor={church.id === selectedId ? colorSet.primary4 : colorSet.cyan6}
                        onPress={() => setSelectedId(church.id)}
                        onCalloutPress={() => openChurch(church)}
                    />
                ))}
            </MapView>

            <View style={[styles.topBar, { top: insets.top + 8 }]}>
                <SearchBar search={search} setSearch={setSearch} />
                {searchResults.length > 0 && (
                    <View style={styles.results}>
                        <FlatList
                            data={searchResults}
                            keyExtractor={(church) => church.id.toString()}
                            keyboardShouldPersistTaps="handled"
                            renderItem={({ item }) => (
                                <TouchableOpacity style={styles.resultRow} onPress={() => focusChurch(item)}>
                                    <Ionicons name="location-outline" size={18} color={colorSet.secondary6} />
                                    <View style={{ flex: 1 }}>
                                        <Text numberOfLines={1} className="text-white text-base font-semibold">
                                            {item.name}
                                        </Text>
                                        {item.formatted_address && (
                                            <Text numberOfLines={1} className="text-secondary6 text-xs">
                                                {item.formatted_address}
                                            </Text>
                                        )}
                                    </View>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                )}
            </View>

            <TouchableOpacity
                accessibilityLabel="Show my location"
                style={[styles.locateButton, { top: insets.top + 72 }]}
                onPress={() => goToUserLocation(true)}
            >
                <Ionicons name="navigate" size={22} color={colorSet.white} />
            </TouchableOpacity>

            {(tooFarOut || loadingChurches) && (
                <View style={[styles.status, { top: insets.top + 76 }]}>
                    {loadingChurches ? (
                        <ActivityIndicator color={colorSet.white} />
                    ) : (
                        <Text className="text-white text-sm">Zoom in to see churches</Text>
                    )}
                </View>
            )}

            <View style={styles.bottom}>
                <Pressable style={{ alignSelf: "flex-end" }} onPress={() => Linking.openURL("https://www.openstreetmap.org/copyright")}>
                    <Text style={styles.attribution}>Church data © OpenStreetMap contributors</Text>
                </Pressable>
                {nearest.length > 0 && (
                    <FlatList
                        ref={listRef}
                        horizontal
                        data={nearest}
                        keyExtractor={(church) => church.id.toString()}
                        showsHorizontalScrollIndicator={false}
                        snapToInterval={cardWidth + cardGap}
                        decelerationRate="fast"
                        contentContainerStyle={{ paddingHorizontal: (width - cardWidth) / 2, gap: cardGap }}
                        getItemLayout={(_, index) => ({
                            length: cardWidth + cardGap,
                            offset: (cardWidth + cardGap) * index,
                            index,
                        })}
                        onMomentumScrollEnd={(e) => {
                            const index = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + cardGap));
                            const church = nearest[Math.min(Math.max(index, 0), nearest.length - 1)];
                            if (church) setSelectedId(church.id);
                        }}
                        renderItem={({ item }) => (
                            <ChurchCard
                                church={item}
                                width={cardWidth}
                                selected={item.id === selectedId}
                                onPress={() => openChurch(item)}
                            />
                        )}
                    />
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    topBar: {
        position: "absolute",
        left: 16,
        right: 16,
        zIndex: 10,
    },
    results: {
        marginTop: 8,
        maxHeight: 320,
        borderRadius: 16,
        backgroundColor: colorSet.neutral11,
        overflow: "hidden",
    },
    resultRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colorSet.neutral12,
    },
    locateButton: {
        position: "absolute",
        right: 16,
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colorSet.neutral11,
        alignItems: "center",
        justifyContent: "center",
    },
    status: {
        position: "absolute",
        alignSelf: "center",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 16,
        backgroundColor: "rgba(10, 11, 20, 0.85)",
    },
    bottom: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 28,
        gap: 6,
    },
    attribution: {
        color: colorSet.secondary6,
        fontSize: 10,
        marginRight: 16,
        textShadowColor: "black",
        textShadowRadius: 2,
    },
});
