import { useContext, useEffect, useRef, useState } from "react";
import {
    View,
    TouchableOpacity,
    Image,
    Text,
    Animated,
    StyleSheet,
    useWindowDimensions,
    Dimensions,
    ActivityIndicator,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import CurrentLocationIcon from "../../assets/icons/currentlocation.svg";
import { FontAwesome } from "@expo/vector-icons";
import { AuthContext, Church } from "../authentication/AuthProvider";
import * as Location from "expo-location";
import { colorSet } from "../GlobalStyles";
import { router } from "expo-router/build/exports";
import { supabase } from "@/supabase";
import { toastError } from "../GlobalFunctions";
import { FlatList } from "react-native-gesture-handler";

export default function ViewMap({
    mapView,
    scrollRef,
    onMarkerandCardPress,
}: {
    mapView: React.RefObject<MapView | null>;
    scrollRef: React.RefObject<FlatList<any> | null>;
    onMarkerandCardPress: (marker: Church, index: number) => void;
}) {
    const [start, setStart] = useState(0); // start index for slicing
    const [end, setEnd] = useState(10); // end index for slicing
    const { location, setLocation, churches, user, setUser } = useContext(AuthContext);
    const { height, width } = useWindowDimensions();
    const indexRef = useRef(0);
    const animation = useRef(new Animated.Value(0));
    const regionTimeout = useRef<NodeJS.Timeout | null>(null);
    const [curlat, setCurlat] = useState(40.73061);
    const [curlong, setCurlong] = useState(-73.935242);

    const CARD_HEIGHT = height / 14;
    const CARD_WIDTH = height / 3 - 50;

    // console.log("churches in ViewMap:", churches);

    useEffect(() => {
        if (location) {
            setCurlat(location.latitude);
            setCurlong(location.longitude);
        }
    }, [location]);

    const mapStyle = [
        {
            elementType: "geometry",
            stylers: [
                {
                    color: "#242f3e",
                },
            ],
        },
        {
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#746855",
                },
            ],
        },
        {
            elementType: "labels.text.stroke",
            stylers: [
                {
                    color: "#242f3e",
                },
            ],
        },
        {
            featureType: "administrative.land_parcel",
            elementType: "labels",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "administrative.locality",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#d59563",
                },
            ],
        },
        {
            featureType: "poi",
            elementType: "labels.text",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "poi",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#d59563",
                },
            ],
        },
        {
            featureType: "poi.business",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "poi.park",
            elementType: "geometry",
            stylers: [
                {
                    color: "#263c3f",
                },
            ],
        },
        {
            featureType: "poi.park",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#6b9a76",
                },
            ],
        },
        {
            featureType: "road",
            elementType: "geometry",
            stylers: [
                {
                    color: "#38414e",
                },
            ],
        },
        {
            featureType: "road",
            elementType: "geometry.stroke",
            stylers: [
                {
                    color: "#212a37",
                },
            ],
        },
        {
            featureType: "road",
            elementType: "labels.icon",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "road",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#9ca5b3",
                },
            ],
        },
        {
            featureType: "road.highway",
            elementType: "geometry",
            stylers: [
                {
                    color: "#746855",
                },
            ],
        },
        {
            featureType: "road.highway",
            elementType: "geometry.stroke",
            stylers: [
                {
                    color: "#1f2835",
                },
            ],
        },
        {
            featureType: "road.highway",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#f3d19c",
                },
            ],
        },
        {
            featureType: "road.local",
            elementType: "labels",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "transit",
            stylers: [
                {
                    visibility: "off",
                },
            ],
        },
        {
            featureType: "transit",
            elementType: "geometry",
            stylers: [
                {
                    color: "#2f3948",
                },
            ],
        },
        {
            featureType: "transit.station",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#d59563",
                },
            ],
        },
        {
            featureType: "water",
            elementType: "geometry",
            stylers: [
                {
                    color: "#17263c",
                },
            ],
        },
        {
            featureType: "water",
            elementType: "labels.text.fill",
            stylers: [
                {
                    color: "#515c6d",
                },
            ],
        },
        {
            featureType: "water",
            elementType: "labels.text.stroke",
            stylers: [
                {
                    color: "#17263c",
                },
            ],
        },
    ];

    function currentLocAnimate() {
        mapView?.current?.animateToRegion(
            {
                latitude: curlat,
                longitude: curlong,
                latitudeDelta: 0.004757,
                longitudeDelta: 0.006866,
            },
            1000
        );
    }

    const animateMap = async () => {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
            toastError("Location permission denied. Please enable location services to continue.");
            return;
        }
        const { coords } = await Location.getCurrentPositionAsync({});
        setCurlat(coords.latitude);
        setCurlong(coords.longitude);
        setLocation({ latitude: coords.latitude, longitude: coords.longitude });
        currentLocAnimate();
    };

    useEffect(() => {
        indexRef.current = 0;
        animation.current = new Animated.Value(0);

        const animatedListener = animation.current.addListener(({ value }) => {
            let index = Math.floor(value / CARD_WIDTH + 0.3);

            if (index >= churches.length) {
                index = churches.length - 1;
            }
            if (index <= 0) {
                index = 0;
            }

            if (regionTimeout.current) clearTimeout(regionTimeout.current);
            regionTimeout.current = setTimeout(() => {
                if (indexRef.current !== index) {
                    indexRef.current = index;
                    // Assuming you have access to mapRef for the Animated.MapView
                    mapView.current?.animateToRegion(
                        {
                            latitude: churches[index].lat,
                            longitude: churches[index].lng,
                            latitudeDelta: 0.004757,
                            longitudeDelta: 0.006866,
                        },
                        350
                    );
                }
            }, 10);
        });

        return () => {
            // Clean-up logic here (equivalent to componentWillUnmount)
            animation.current.removeListener(animatedListener);
            if (regionTimeout.current) clearTimeout(regionTimeout.current);
        };
    }, []);

    // useEffect(() => {
    //     const timer = setTimeout(() => {
    //         console.log("Scrolling to index 3");
    //         scrollRef.current?.scrollToIndex({
    //             index: 3, // change this number to test
    //             animated: true,
    //         });
    //     }, 1000); // small delay so the list fully mounts

    //     return () => clearTimeout(timer);
    // }, []);

    if (!user)
        return (
            <View
                style={{
                    flex: 1,
                    justifyContent: "center",
                    alignItems: "center",
                    backgroundColor: colorSet.primary1,
                }}
            >
                <ActivityIndicator size="large" />
            </View>
        );

    return (
        <View>
            <TouchableOpacity
                style={{
                    position: "absolute",
                    flex: 1,
                    top: height * 0.026,
                    left: width * 0.802666667,
                    height: width * 0.133333333,
                    width: width * 0.133333333,
                    borderRadius: 999,
                    backgroundColor: colorSet.neutral12,
                    justifyContent: "center",
                    alignItems: "center",
                    zIndex: 999,
                }}
                onPress={() => [console.log("Recenter Pressed"), animateMap()]}
            >
                <CurrentLocationIcon height={width * 0.064} />
            </TouchableOpacity>
            <MapView
                ref={mapView}
                style={{
                    flex: 1,
                    height: height * 0.832,
                    width: width,
                    justifyContent: "flex-end",
                    alignItems: "center",
                    borderRadius: 20,
                }}
                initialRegion={{
                    latitude: curlat,
                    longitude: curlong,
                    latitudeDelta: 0.004757,
                    longitudeDelta: 0.006866,
                }}
                customMapStyle={mapStyle}
                onMapReady={() => currentLocAnimate()}
                userInterfaceStyle="dark"
                loadingEnabled={true}
                loadingIndicatorColor="#606060"
                loadingBackgroundColor={colorSet.primary1}
                showsCompass={false}
            >
                <Marker coordinate={{ latitude: curlat, longitude: curlong }} anchor={{ x: 0.5, y: 0.5 }}>
                    <Image
                        source={require("../../assets/icons/location.png")}
                        style={{
                            height: width * 0.09,
                            width: width * 0.09,
                        }}
                    />
                </Marker>
                {churches.map((marker, index) => (
                    <Marker
                        key={index}
                        coordinate={{ latitude: marker.lat, longitude: marker.lng }}
                        anchor={{ x: 0.5, y: 1 }}
                        onPress={() => onMarkerandCardPress(marker, index)}
                    >
                        <Animated.View style={styles.markerWrap}>
                            <View style={styles.markerInnerCircle}>
                                <Animated.Image
                                    source={{
                                        uri: marker.photo_name
                                            ? `https://places.googleapis.com/v1/${marker.photo_name}/media?maxWidthPx=400&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
                                            : "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png",
                                    }}
                                    style={styles.markerImage}
                                    resizeMode={marker.photo_name ? "cover" : "contain"}
                                    resizeMethod={"resize"}
                                />
                            </View>
                        </Animated.View>
                    </Marker>
                ))}
            </MapView>
            <Animated.FlatList
                ref={scrollRef}
                initialNumToRender={Math.min(10, churches.length)}
                onEndReached={() => {
                    console.log("onEndReached called. Current end:", end, "churches length:", churches.length);
                    // User has scrolled to the bottom, append data
                    if (end < churches.length) {
                        console.log("End reached, appending data: ", end, end + 10);
                        setEnd((prevEnd) => prevEnd + 10);
                    }
                }}
                onScroll={(e) => {
                    if (e.nativeEvent.contentOffset.y == 0 && start > 0) {
                        console.log("Start reached, prepending data: ", start, start - 10);
                        // User has scrolled to the top, prepend data
                        setStart((prevStart) => prevStart - 10);
                    }
                }}
                initialScrollIndex={0}
                onScrollToIndexFailed={(info) => {
                    console.log("ScrollToIndex failed, using fallback offset scroll:", info);
                    // Use the provided average item length to calculate offset
                    const offset = Math.max(0, info.averageItemLength * info.index);
                    scrollRef.current?.scrollToOffset({ offset: offset, animated: true });
                }}
                horizontal
                scrollEventThrottle={1}
                showsHorizontalScrollIndicator={false}
                snapToInterval={CARD_WIDTH * 1.2 + 20}
                snapToAlignment="center"
                style={{ ...styles.scrollView, width: width }}
                contentContainerStyle={{
                    paddingLeft: (width - CARD_WIDTH * 1.2) / 2,
                    paddingRight: (width - CARD_WIDTH * 1.2) / 2,
                }}
                data={churches}
                keyExtractor={(item) => item.id.toString()}
                // getItemLayout={(_, index) => ({
                //     length: CARD_WIDTH * 1.2 + 20,
                //     offset: (CARD_WIDTH * 1.2 + 20) * index,
                //     index,
                // })}
                getItemLayout={(data, index) => {
                    const length = CARD_WIDTH * 1.2 + 20;
                    const offset = length * index;
                    // console.log("getItemLayout →", { index, length, offset });
                    return { length, offset, index };
                }}
                renderItem={({ item: marker, index }) => {
                    // console.log("Rendering marker:", marker);
                    return (
                        <TouchableOpacity
                            style={{ ...styles.card, height: CARD_HEIGHT, width: CARD_WIDTH * 1.2 }}
                            onPress={() => onMarkerandCardPress(marker, index)}
                        >
                            {/* if photo reference is undefined, use icon, which is a square, so also alter styles */}
                            <Image
                                source={{
                                    uri: marker.photo_name
                                        ? `https://places.googleapis.com/v1/${marker.photo_name}/media?maxWidthPx=400&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
                                        : "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png",
                                }}
                                style={
                                    marker.photo_name
                                        ? styles.cardImage
                                        : [
                                              styles.cardImage,
                                              { borderRadius: 70, width: 40, height: 40, flex: 1, marginLeft: "2%" },
                                          ]
                                }
                                resizeMode="cover"
                            />
                            <View style={styles.textContent}>
                                <Text numberOfLines={1} style={styles.cardtitle}>
                                    {marker.name}
                                </Text>
                                <Text numberOfLines={1} style={styles.cardAddress}>
                                    {marker.formatted_address}
                                </Text>
                            </View>
                            <FontAwesome.Button
                                style={{
                                    flex: 1,
                                    justifyContent: "center",
                                    alignItems: "center",
                                    textAlign: "center",
                                    marginRight: 0,
                                }}
                                name="arrow-right"
                                size={25}
                                backgroundColor={colorSet.primary1}
                                color={"white"}
                                iconStyle={{ marginLeft: 4, marginRight: 4 }}
                                onPress={async () => {
                                    // update user.favorites with recents before navigating to church details
                                    const { data, error } = await supabase
                                        .from("users")
                                        .select("favorites")
                                        .eq("email", user.email)
                                        .single();
                                    if (error) console.log("error:", error);
                                    else {
                                        console.log("data.favorites:", data.favorites);
                                        setUser({ ...user, favorites: data.favorites });
                                    }
                                    router.push({
                                        pathname: "/(tabs)/church-details",
                                        params: { churchId: marker.id },
                                    });
                                }}
                            />
                        </TouchableOpacity>
                    );
                }}
                // onLayout={() => {
                //     console.log("onLayout fired, scrolling to index 2");
                //     scrollRef.current?.scrollToIndex({
                //         index: 2,
                //         animated: true,
                //     });
                // }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    scrollView: {
        position: "absolute",
        bottom: "12.5%",
        left: 0,
        right: 0,
        // backgroundColor: colorSet.primary1,
        // zIndex: 999,
        paddingVertical: 10,
    },
    cardImage: {
        flex: 2,
        width: "100%",
        height: "100%",
        alignSelf: "center",
        borderRadius: 12,
    },
    card: {
        padding: 10,
        elevation: 2,
        backgroundColor: "#FFF",
        marginHorizontal: 10,
        shadowColor: "#000",
        shadowRadius: 5,
        shadowOpacity: 0.3,
        shadowOffset: { width: 2, height: -2 },
        overflow: "hidden",
        borderRadius: 12,
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        columnGap: "10%",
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
    markerWrap: {
        alignItems: "center",
        justifyContent: "center",
        width: 40,
        height: 40,
        shadowColor: colorSet.neutral11,
        shadowOpacity: 0.8,
        shadowRadius: 2,
        shadowOffset: {
            height: 1,
            width: 1,
        },
        backgroundColor: "transparent",
    },
    markerInnerCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: "#fff",
        borderWidth: 2,
        borderColor: "#fff",
        alignItems: "center",
        justifyContent: "center",
    },
    markerImage: {
        width: 28,
        height: 28,
        borderRadius: 14,
        overflow: "hidden",
    },
});
