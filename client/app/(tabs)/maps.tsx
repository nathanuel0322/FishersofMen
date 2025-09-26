import React, { createRef, useContext, useEffect, useRef, useState } from "react";
import {
    Dimensions,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
    useWindowDimensions,
    Image,
    Text,
    Pressable,
    ImageStyle,
    Animated,
} from "react-native";
import ProfileIcon from "../../assets/icons/profile.svg";
import { FontAwesome } from "@expo/vector-icons";
import { router } from "expo-router";
import MapView from "react-native-maps";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import SearchBar from "@/components/maps/SearchBar";
import ViewMap from "@/components/maps/ViewMap";
import { FlatList } from "react-native-gesture-handler";

const { width, height } = Dimensions.get("window");

const CARD_HEIGHT = height / 14;
const LATITUDE_OFFSET = 0.0001;

export default function Maps() {
    const { height, width } = useWindowDimensions();
    const [search, setSearch] = useState("");
    const [searchResults, setSearchResults] = useState<Church[]>([]);
    const [isPressableVisible, setIsPressableVisible] = useState(true);
    const [isScrollViewVisible, setIsScrollViewVisible] = useState(true);
    const { churches } = useContext(AuthContext);
    const mapView = createRef<MapView>();
    const scrollRef = useRef<FlatList>(null);

    useEffect(() => {
        if (search === "") {
            setSearchResults([]);
        } else {
            setSearchResults(
                churches.filter((church) => containsAllLetters(church.name.toLowerCase(), search.toLowerCase()))
            );
        }
        // If searchResults is not empty, set isPressableVisible to true
        if (searchResults.length !== 0) {
            setIsPressableVisible(true);
        }
    }, [search]);

    useEffect(() => {
        if (searchResults.length > 0) {
            setIsScrollViewVisible(true);
        }
    }, [searchResults]);

    function containsAllLetters(word: string, search: string) {
        let letters = Array.from(search);
        return letters.every((letter) => word.includes(letter));
    }

    const onMarkerandCardPress = (marker: Church, index: number) => {
        setIsPressableVisible(false);
        setIsScrollViewVisible(false);
        if (!mapView.current || !scrollRef.current) return;

        mapView.current.animateToRegion(
            {
                latitude: marker.lat - LATITUDE_OFFSET,
                longitude: marker.lng,
                latitudeDelta: 0.004757,
                longitudeDelta: 0.006866,
            },
            1000
        );

        // Use the provided index, or find it in the churches array
        const targetIndex = index !== undefined ? index : churches.findIndex((church) => church.name === marker.name);

        console.log("scrolling to:", targetIndex, "of", churches.length, "churches");

        // Ensure index is valid before scrolling
        if (targetIndex >= 0 && targetIndex < churches.length && scrollRef.current) {
            try {
                scrollRef.current.scrollToIndex({
                    index: targetIndex,
                    animated: true,
                    // viewPosition: 0.5,
                });
            } catch (error) {
                console.error("Error scrolling to index:", error);
                // Fallback to scrollToOffset
                const estimatedOffset = targetIndex * (height / 3 - 50 + 40); // CARD_WIDTH + margin
                scrollRef.current.scrollToOffset({
                    offset: estimatedOffset,
                    animated: true,
                });
            }
        }
    };

    return (
        <View style={styles.container}>
            <View
                style={{
                    flex: 1,
                    width: width - 41,
                    height: 55,
                    flexDirection: "row",
                    marginHorizontal: 18,
                    paddingHorizontal: -5,
                    gap: 8,
                    alignItems: "center",
                    justifyContent: "space-between",
                }}
                className="my-[2vh]"
            >
                {isPressableVisible && searchResults.length !== 0 && (
                    <Pressable
                        style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: -18,
                            right: 0,
                            backgroundColor: "rgba(0, 0, 0, 0.5)",
                            zIndex: 10,
                            height: height,
                            width: width,
                        }}
                        onPress={() => {
                            setSearchResults([]);
                            setIsPressableVisible(false);
                        }}
                    ></Pressable>
                )}
                <TouchableOpacity
                    style={{
                        flex: 1,
                        borderRadius: 18,
                        backgroundColor: colorSet.neutral11,
                        alignItems: "center",
                        justifyContent: "center",
                        height: "100%",
                    }}
                    onPress={() => router.push("/profile")}
                >
                    <ProfileIcon width={20} height={20} style={{ marginHorizontal: 4 }} />
                </TouchableOpacity>
                <View style={{ flex: 5, zIndex: 20 }} id="search">
                    <SearchBar
                        search={search}
                        setSearch={setSearch}
                        onPressFunc={() => {
                            setIsScrollViewVisible(true);
                        }}
                    />
                    {isScrollViewVisible && searchResults.length !== 0 && (
                        <ScrollView
                            style={{
                                flexDirection: "column",
                                position: "absolute",
                                marginTop: height * 0.075,
                                width: "100%",
                                maxHeight: height * 0.8,
                            }}
                        >
                            {searchResults.map((church, key) => (
                                <TouchableOpacity
                                    key={key}
                                    style={styles.card}
                                    onPress={() =>
                                        // navigation.navigate('ChurchDetails', { church: church })
                                        onMarkerandCardPress(church, key)
                                    }
                                >
                                    {/* if photo  reference is undefined, use icon, which is a square, so also alter styles */}
                                    <Image
                                        source={{
                                            uri: church.photo_name
                                                ? `https://places.googleapis.com/v1/${church.photo_name}/media?maxWidthPx=400&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
                                                : "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png",
                                        }}
                                        style={
                                            church.photo_name
                                                ? (styles.cardImage as ImageStyle)
                                                : ([
                                                      styles.cardImage,
                                                      {
                                                          borderRadius: 70,
                                                          width: 40,
                                                          height: 40,
                                                          flex: 1,
                                                          marginLeft: "2%",
                                                      },
                                                  ] as ImageStyle[])
                                        }
                                        resizeMode="cover"
                                    />
                                    <View style={styles.textContent}>
                                        <Text numberOfLines={1} style={styles.cardtitle}>
                                            {church.name}
                                        </Text>
                                        <Text numberOfLines={1} style={styles.cardAddress}>
                                            {church.formatted_address}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    )}
                </View>
                <TouchableOpacity
                    style={{
                        flex: 1,
                        borderRadius: 18,
                        backgroundColor: colorSet.neutral11,
                        alignItems: "center",
                        justifyContent: "center",
                        height: "100%",
                    }}
                    onPress={() => router.push("/(tabs)/feed")}
                >
                    <FontAwesome name="globe" size={24} color="white" />
                </TouchableOpacity>
            </View>
            <View
                style={{
                    bottom: 0,
                    zIndex: 1,
                }}
            >
                <ViewMap mapView={mapView} scrollRef={scrollRef} onMarkerandCardPress={onMarkerandCardPress} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        position: "absolute",
        // top: 56,
        backgroundColor: colorSet.primary1,
        // gap: "5%",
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
        width: "100%",
        overflow: "hidden",
        borderRadius: 12,
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        columnGap: "10%",
        marginVertical: height * 0.005,
    },
    cardImage: {
        flex: 2,
        width: "100%",
        height: "100%",
        alignSelf: "center",
        borderRadius: 12,
    },
    textContent: {
        flex: 5,
        textAlign: "center",
    },
    cardtitle: {
        fontSize: 12,
        marginTop: 5,
        fontWeight: "bold",
        textAlign: "center",
    },
    cardAddress: {
        fontSize: 12,
        color: "#444",
        textAlign: "center",
    },
});
