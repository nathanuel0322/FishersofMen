import { useContext, useEffect } from "react";
import { View, TouchableOpacity, Image, StyleSheet, useWindowDimensions, ActivityIndicator } from "react-native";
import MapView, { Marker } from "react-native-maps";
import CurrentLocationIcon from "../../assets/icons/currentlocation.svg";
import { AuthContext } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";
import { churchPhotoUrl } from "../GlobalFunctions";
import ChurchCarousel from "./ChurchCarousel";
import useUserLocation from "./useUserLocation";
import { CLOSE_ZOOM, DEFAULT_CENTER, ViewMapProps } from "./types";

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

export default function ViewMap({ mapView, scrollRef, churches, selectedIndex, onMarkerandCardPress }: ViewMapProps) {
    const { user } = useContext(AuthContext);
    const { location, locate } = useUserLocation();
    const { height, width } = useWindowDimensions();
    const center = location ?? DEFAULT_CENTER;

    const animateTo = (latitude: number, longitude: number, duration = 1000) =>
        mapView.current?.animateToRegion({ latitude, longitude, ...CLOSE_ZOOM }, duration);

    // Center on the user once we know where they are.
    useEffect(() => {
        if (location) animateTo(location.latitude, location.longitude);
    }, [location?.latitude, location?.longitude]);

    const recenter = async () => {
        const coords = await locate();
        if (coords) animateTo(coords.latitude, coords.longitude);
    };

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
                accessibilityLabel="Center on my location"
                onPress={recenter}
            >
                <CurrentLocationIcon height={width * 0.064} />
            </TouchableOpacity>
            <MapView
                ref={mapView as React.RefObject<MapView>}
                style={{
                    height: height * 0.832,
                    width: width,
                    borderRadius: 20,
                }}
                initialRegion={{ ...center, ...CLOSE_ZOOM }}
                customMapStyle={mapStyle}
                userInterfaceStyle="dark"
                loadingEnabled={true}
                loadingIndicatorColor="#606060"
                loadingBackgroundColor={colorSet.primary1}
                showsCompass={false}
            >
                {location && (
                    <Marker coordinate={location} anchor={{ x: 0.5, y: 0.5 }}>
                        <Image
                            source={require("../../assets/icons/location.png")}
                            style={{
                                height: width * 0.09,
                                width: width * 0.09,
                            }}
                        />
                    </Marker>
                )}
                {churches.map((marker, index) => (
                    <Marker
                        key={marker.id}
                        coordinate={{ latitude: marker.lat, longitude: marker.lng }}
                        anchor={{ x: 0.5, y: 1 }}
                        onPress={() => onMarkerandCardPress(marker, index)}
                        zIndex={index === selectedIndex ? 2 : 1}
                    >
                        <View style={styles.markerWrap}>
                            <View
                                style={[
                                    styles.markerInnerCircle,
                                    index === selectedIndex && { borderColor: colorSet.primary4 },
                                ]}
                            >
                                <Image
                                    source={{ uri: churchPhotoUrl(marker) }}
                                    style={styles.markerImage}
                                    resizeMode={marker.photo_name ? "cover" : "contain"}
                                    resizeMethod={"resize"}
                                />
                            </View>
                        </View>
                    </Marker>
                ))}
            </MapView>
            <ChurchCarousel
                churches={churches}
                scrollRef={scrollRef}
                selectedIndex={selectedIndex}
                onCardPress={onMarkerandCardPress}
                onSnap={(index) => animateTo(churches[index].lat, churches[index].lng, 350)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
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
