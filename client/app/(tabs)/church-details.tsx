import { Image, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { useContext, useEffect, useState } from "react";
import Animated from "react-native-reanimated";
import { Path, Svg } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { supabase } from "@/supabase";
import { prettyPrint } from "@/components/GlobalFunctions";

const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function ChurchDetails() {
    const { user, churches } = useContext(AuthContext);
    // console.log("user favorites:", user.favorites)
    const { churchId } = useLocalSearchParams();
    const [isFavorite, setIsFavorite] = useState<boolean | null>(null);
    const [church, setChurch] = useState<Church | null>(null);

    useEffect(() => {
        console.log("isFavorite changed to:", isFavorite);
    }, [isFavorite]);

    useEffect(() => {
        if (!user || !church || user.favorites === undefined) return;
        setIsFavorite(user.favorites?.includes(church.id));
    }, [user, church]);

    useEffect(() => {
        if (!user) return;
        // get church using churchId from params
        // console.log("churchId from params:", churchId, "churches:", churches.length);
        const foundChurch = churches.find((c) => c.id === Number(churchId));
        if (foundChurch) {
            setChurch(foundChurch);
            const fav = user.favorites?.includes(foundChurch.id);
            if (fav !== undefined) setIsFavorite(fav);
        } else console.log("Church not found with id:", churchId);
    }, [churchId, churches]);

    const openMaps = () => {
        const url = Platform.select({
            ios: `maps://app?saddr=CURRENT_LOCATION&daddr=${church?.lat},${church?.lng}&q=${encodeURIComponent(
                (church as Church).name
            )}&dirflg=d`,
            // ios: `http://maps.apple.com/?ll=${church.lat},${church.lng}&q=${encodeURIComponent(church.name)}`,
            android: `geo:${church?.lat},${church?.lng}`,
        });

        if (!url) return;

        Linking.canOpenURL(url)
            .then((supported) => {
                if (!supported) console.log("Can't handle URL: " + url);
                else return Linking.openURL(url);
            })
            .catch((err) => console.error("An error occurred", err));
    };

    if (!user || !church) return null;

    return (
        <View className="gap-[12.5vh]" style={styles.container}>
            <View
                style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    width: "95%",
                    top: "7.5%",
                    alignItems: "center",
                }}
            >
                {/* Back Button */}
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={{ padding: 16, borderRadius: 16, backgroundColor: colorSet.neutral11 }}
                >
                    <Ionicons name="chevron-back" size={24} color="white" />
                </TouchableOpacity>
                {/* Favorite Button */}
                <TouchableOpacity
                    style={{ alignItems: "center", justifyContent: "center", padding: 16 }}
                    onPress={async () => {
                        console.log("isFavorite initially:", isFavorite);
                        setIsFavorite(!isFavorite);
                        if (isFavorite) {
                            const { error } = await supabase
                                .from("users")
                                .update({
                                    favorites: user.favorites
                                        ? user.favorites.filter((favorite) => favorite !== church.id)
                                        : [],
                                })
                                .eq("email", user.email);
                            if (error) console.log("error:", error);
                        } else {
                            console.log(
                                "favorites will now be:",
                                user.favorites ? [...user.favorites, church.id] : [church.id]
                            );
                            const { error } = await supabase
                                .from("users")
                                .update({ favorites: user.favorites ? [...user.favorites, church.id] : [church.id] })
                                .eq("email", user.email);
                            if (error) console.log("error:", error);
                        }
                    }}
                >
                    {/* <Feather name="star" size={36} color="yellow" /> */}
                    <Svg width="50" height="50" viewBox="-5 -5 60 60">
                        <AnimatedPath
                            d="M25 2.5l7.5 15 16.5 2.5-12 11.5 3 17.5-15.5-8.5-15.5 8.5 3-17.5-12-11.5 16.5-2.5z"
                            stroke="yellow"
                            strokeWidth={4}
                            fill={isFavorite ? "yellow" : "none"}
                        />
                    </Svg>
                </TouchableOpacity>
            </View>
            <View className="flex flex-col items-center gap-4 w-full h-[60vh]">
                <Image
                    className="h-[25vh]"
                    style={{
                        width: "50%",
                        borderRadius: 12,
                    }}
                    source={{
                        uri: church.photo_name
                            ? `https://places.googleapis.com/v1/${church.photo_name}/media?maxWidthPx=400&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
                            : "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png",
                    }}
                />
                <Text style={styles.text}>{church.name}</Text>
                {/* Text will be underlined and blue, and when clicked, it will open the map app */}
                <Text style={styles.text}>{church.formatted_address}</Text>
                <TouchableOpacity
                    style={styles.directions}
                    onPress={() => {
                        openMaps();
                    }}
                >
                    <Text style={styles.directionsText}>Get Directions</Text>
                    <MaterialIcons name="directions" size={30} color="black" />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0A0B14",
        alignItems: "center",
        justifyContent: "flex-start",
        // gap: '50%',
        paddingHorizontal: "5%",
    },
    label: {
        // underline text and make it gray
        textDecorationLine: "underline",
        color: "gray",
        fontSize: 20,
    },
    text: {
        fontSize: 28,
        fontWeight: "600",
        color: "white",
        textAlign: "center",
    },
    directions: {
        backgroundColor: "white",
        paddingHorizontal: "5%",
        paddingVertical: "2.5%",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        // gap: '2.5%',
        borderRadius: 16,
    },
    directionsText: {
        fontSize: 24,
        fontWeight: "600",
    },
});
