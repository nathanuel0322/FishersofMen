import { Image, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialIcons, Ionicons, Feather } from '@expo/vector-icons';
import GlobalStyles from "../GlobalStyles";
import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../components/global/AuthProvider";
import { supabase } from "../../supabase";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import { Path, Svg } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function ChurchDetails({ navigation, route }) {
    const { user } = useContext(AuthContext);
    console.log("user favorites:", user.favorites)
    const { church } = route.params
    const [isFavorite, setIsFavorite] = useState(user.favorites?.includes(church.id));

    useEffect(() => {
        console.log("isFavorite changed to:", isFavorite);
    }, [isFavorite]);

    console.log("church:", church);

    const openMaps = () => {
        const url = Platform.select({
            ios: `maps://app?saddr=CURRENT_LOCATION&daddr=${church.lat},${church.lng}&q=${encodeURIComponent(church.name)}&dirflg=d`,
            // ios: `http://maps.apple.com/?ll=${church.lat},${church.lng}&q=${encodeURIComponent(church.name)}`,
            android: `geo:${church.lat},${church.lng}`
        });
      
        Linking.canOpenURL(url)
          .then((supported) => {
            if (!supported) {
              console.log("Can't handle URL: " + url);
            } else {
              return Linking.openURL(url);
            }
          })
          .catch((err) => console.error('An error occurred', err));
    };

    return (
        <View style={styles.container}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '90%', position: 'absolute', top: '7.5%', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => navigation.goBack()}
                    style={{ padding: 16, borderRadius: 16, backgroundColor: GlobalStyles.colorSet.neutral11 }}
                >
                    <Ionicons name="chevron-back" size={24} color="white" />
                </TouchableOpacity>
                <TouchableOpacity style={{ alignItems: 'center', justifyContent: 'center', padding: 16 }}
                    onPress={async() => {
                        console.log("isFavorite initially:", isFavorite)
                        setIsFavorite(!isFavorite);
                        if (isFavorite) {
                            const { error } = await supabase.from('users')
                            .update({ favorites: user.favorites ? user.favorites.filter(favorite => favorite !== church.id) : [] })
                            .eq('email', user.email);
                            if (error) console.log("error:", error);
                        } else {
                            console.log("favorites will now be:", user.favorites ? [...user.favorites, church.id] : [church.id])
                            const { error } = await supabase.from('users')
                            .update({ favorites: user.favorites ? [...user.favorites, church.id] : [church.id] })
                            .eq('email', user.email);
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
                            fill={isFavorite ? 'yellow' : 'none'}
                        />
                    </Svg>
                </TouchableOpacity>
            </View>
            <Image style={styles.image} source={{ uri: church.photo_reference ?
                `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${church.photo_reference}&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
            :
                "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png"
            }} />
            <Text style={styles.text}>{church.name}</Text>
            {/* Text will be underlined and blue, and when clicked, it will open the map app */}
            <Text style={styles.text}>{church.formatted_address}</Text>
            <TouchableOpacity style={styles.directions} onPress={() => {openMaps()}}>
                <Text style={styles.directionsText}>Get Directions</Text>
                <MaterialIcons name="directions" size={30} color="black" />
            </TouchableOpacity>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0A0B14",
        alignItems: "center",
        justifyContent: "center",
        gap: '50%',
        paddingHorizontal: '5%',
    },
    image: {
        width: '50%',
        height: '25%',
        borderRadius: 12
    },
    label: {
        // underline text and make it gray
        textDecorationLine: 'underline',
        color: 'gray',
        fontSize: 20,
    },
    text: {
        fontSize: 28,
        fontWeight: "600",
        color: 'white',
        textAlign: 'center',
    },
    directions: {
        backgroundColor: "white",
        paddingHorizontal: "5%",
        paddingVertical: "2.5%",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: '2.5%',
        borderRadius: 16
    },
    directionsText: {
        fontSize: 24,
        fontWeight: "600",
    },
});