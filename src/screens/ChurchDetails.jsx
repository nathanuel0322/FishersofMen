import { Image, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import GlobalStyles from "../GlobalStyles";

export default function ChurchDetails({ navigation, route }) {
    const { church } = route.params;
    console.log("church:", church);
    const openMaps = () => {
        const url = Platform.select({
            ios: `maps://app?saddr=CURRENT_LOCATION&daddr=${church.geometry.location.lat},${church.geometry.location.lng}&q=${encodeURIComponent(church.name)}&dirflg=d`,
            // ios: `http://maps.apple.com/?ll=${church.geometry.location.lat},${church.geometry.location.lng}&q=${encodeURIComponent(church.name)}`,
            android: `geo:${church.geometry.location.lat},${church.geometry.location.lng}`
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
            <TouchableOpacity onPress={() => navigation.goBack()}
                style={{ position: 'absolute', top: '7.5%', left: '10%', padding: 16, borderRadius: 16,
                    backgroundColor: GlobalStyles.colorSet.neutral11,
                }}
            >
                <Ionicons name="chevron-back" size={24} color="white" />
            </TouchableOpacity>
            <Image style={styles.image} source={{ uri: church.photos?.[0]?.photo_reference ?
                `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${church.photos?.[0]?.photo_reference}&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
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