import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
    Dimensions,
    Keyboard,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
    useWindowDimensions,
    Image,
    Text,
    Pressable,
    ImageStyle,
} from "react-native";
import ProfileIcon from "../../assets/icons/profile.svg";
import { FontAwesome } from "@expo/vector-icons";
import { router } from "expo-router";
import { FlatList } from "react-native-gesture-handler";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { churchPhotoUrl, distanceMiles, formatMiles } from "@/components/GlobalFunctions";
import SearchBar from "@/components/maps/SearchBar";
import ViewMap from "@/components/maps/ViewMap";
import useUserLocation from "@/components/maps/useUserLocation";
import { CLOSE_ZOOM, MapHandle } from "@/components/maps/types";

const { height } = Dimensions.get("window");

const CARD_HEIGHT = height / 14;
const LATITUDE_OFFSET = 0.0001;

// Every word of the search has to appear in the church's name or address.
function matchesSearch(church: Church, search: string) {
    const haystack = `${church.name} ${church.formatted_address}`.toLowerCase();
    return search
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((word) => haystack.includes(word));
}

export default function Maps() {
    const { height, width } = useWindowDimensions();
    const [search, setSearch] = useState("");
    const [isScrollViewVisible, setIsScrollViewVisible] = useState(true);
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const { churches } = useContext(AuthContext);
    const { location, locate } = useUserLocation();
    const mapView = useRef<MapHandle>(null);
    const scrollRef = useRef<FlatList<Church>>(null);

    // Ask for the user's location once so churches can be sorted by distance.
    useEffect(() => {
        if (!location) locate({ quiet: true });
    }, []);

    // Nearest first once we know where the user is.
    const sortedChurches = useMemo(() => {
        if (!location) return churches;
        return [...churches].sort(
            (a, b) =>
                distanceMiles(location, { latitude: a.lat, longitude: a.lng }) -
                distanceMiles(location, { latitude: b.lat, longitude: b.lng })
        );
    }, [churches, location?.latitude, location?.longitude]);

    const searchResults = useMemo(
        () => (search.trim() === "" ? [] : sortedChurches.filter((church) => matchesSearch(church, search))),
        [search, sortedChurches]
    );

    useEffect(() => {
        if (searchResults.length > 0) setIsScrollViewVisible(true);
    }, [searchResults]);

    const onMarkerandCardPress = (marker: Church, index: number) => {
        setIsScrollViewVisible(false);
        setSelectedIndex(index);
        Keyboard.dismiss();

        mapView.current?.animateToRegion(
            {
                latitude: marker.lat - LATITUDE_OFFSET,
                longitude: marker.lng,
                ...CLOSE_ZOOM,
            },
            1000
        );

        if (index >= 0 && index < sortedChurches.length && scrollRef.current) {
            try {
                scrollRef.current.scrollToIndex({ index, animated: true });
            } catch (error) {
                console.error("Error scrolling to index:", error);
            }
        }
    };

    const showResults = isScrollViewVisible && searchResults.length !== 0;

    return (
        <View className="flex-1 bg-primary1">
            <View
                style={{
                    width: width - 36,
                    height: 55,
                    flexDirection: "row",
                    marginHorizontal: 18,
                    gap: 8,
                    alignItems: "center",
                    justifyContent: "space-between",
                    zIndex: 20,
                }}
                className="my-[2vh]"
            >
                {showResults && (
                    <Pressable
                        style={{
                            position: "absolute",
                            top: 0,
                            left: -18,
                            backgroundColor: "rgba(0, 0, 0, 0.5)",
                            zIndex: 10,
                            height: height,
                            width: width,
                        }}
                        onPress={() => {
                            setIsScrollViewVisible(false);
                            Keyboard.dismiss();
                        }}
                    />
                )}
                <TouchableOpacity
                    style={styles.headerButton}
                    accessibilityLabel="Profile"
                    onPress={() => router.push("/(tabs)/profile")}
                >
                    <ProfileIcon width={20} height={20} style={{ marginHorizontal: 4 }} />
                </TouchableOpacity>
                <View style={{ flex: 5, height: "100%", zIndex: 20 }} id="search">
                    <SearchBar
                        search={search}
                        setSearch={setSearch}
                        onPressFunc={() => {
                            setIsScrollViewVisible(true);
                        }}
                    />
                    {showResults && (
                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            style={{
                                flexDirection: "column",
                                position: "absolute",
                                marginTop: 62,
                                width: "100%",
                                maxHeight: height * 0.7,
                            }}
                        >
                            {searchResults.map((church) => (
                                <TouchableOpacity
                                    key={church.id}
                                    style={styles.card}
                                    // Use the church's position in the full list so the carousel scrolls to the right card.
                                    onPress={() => onMarkerandCardPress(church, sortedChurches.indexOf(church))}
                                >
                                    {/* if photo reference is undefined, use icon, which is a square, so also alter styles */}
                                    <Image
                                        source={{ uri: churchPhotoUrl(church) }}
                                        style={
                                            church.photo_name
                                                ? (styles.cardImage as ImageStyle)
                                                : ([
                                                      styles.cardImage,
                                                      {
                                                          borderRadius: 70,
                                                          width: 40,
                                                          height: 40,
                                                          flex: 0,
                                                          marginLeft: "2%",
                                                      },
                                                  ] as ImageStyle[])
                                        }
                                        resizeMode="cover"
                                    />
                                    <View className="flex-[5]">
                                        <Text numberOfLines={1} className="text-sm font-bold mt-1 text-center">
                                            {church.name}
                                        </Text>
                                        <Text numberOfLines={1} className="text-xs text-gray-500 text-center">
                                            {church.formatted_address}
                                        </Text>
                                        {location && (
                                            <Text
                                                className="text-xs text-center font-semibold"
                                                style={{ color: colorSet.primary4 }}
                                            >
                                                {formatMiles(
                                                    distanceMiles(location, {
                                                        latitude: church.lat,
                                                        longitude: church.lng,
                                                    })
                                                )}
                                            </Text>
                                        )}
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    )}
                </View>
                <TouchableOpacity
                    style={styles.headerButton}
                    accessibilityLabel="Church feed"
                    onPress={() => router.push("/(tabs)/feed")}
                >
                    <FontAwesome name="globe" size={24} color="white" />
                </TouchableOpacity>
            </View>
            <View style={{ zIndex: 1 }}>
                <ViewMap
                    mapView={mapView}
                    scrollRef={scrollRef}
                    churches={sortedChurches}
                    selectedIndex={selectedIndex}
                    onMarkerandCardPress={onMarkerandCardPress}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    headerButton: {
        flex: 1,
        borderRadius: 18,
        backgroundColor: colorSet.neutral11,
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
    },
    card: {
        padding: 10,
        elevation: 2,
        backgroundColor: "#FFF",
        shadowColor: "#000",
        shadowRadius: 5,
        shadowOpacity: 0.3,
        shadowOffset: { width: 2, height: -2 },
        height: CARD_HEIGHT,
        minHeight: 64,
        width: "100%",
        overflow: "hidden",
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        columnGap: 10,
        marginVertical: height * 0.005,
    },
    cardImage: {
        flex: 2,
        width: "100%",
        height: "100%",
        alignSelf: "center",
        borderRadius: 12,
    },
});
