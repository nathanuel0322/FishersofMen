import { ActivityIndicator, Alert, Image, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { useContext, useEffect, useState } from "react";
import Animated from "react-native-reanimated";
import { Path, Svg } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { colorSet, GlobalStyles } from "@/components/GlobalStyles";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";

const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function ChurchDetails() {
    const { user, setUser, churches } = useContext(AuthContext);
    // console.log("user favorites:", user.favorites)
    const { churchId } = useLocalSearchParams();
    const [isFavorite, setIsFavorite] = useState<boolean | null>(null);
    const [church, setChurch] = useState<Church | null>(null);
    const [savingFavorite, setSavingFavorite] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [updatingMembership, setUpdatingMembership] = useState(false);

    useEffect(() => {
        if (!user || !church) return;
        (async () => {
            const { data } = await supabase
                .from("church_admins")
                .select("user_id")
                .eq("church_id", church.id)
                .eq("user_id", user.id)
                .maybeSingle();
            setIsAdmin(!!data);
        })();
    }, [user?.id, church?.id]);

    const isMember = !!church && user?.church_id != null && String(user.church_id) === String(church.id);
    const currentChurch = churches.find((c) => String(c.id) === String(user?.church_id));

    // users belong to one church at a time; church_id null means none
    const setMembership = async (nextChurchId: number | null) => {
        if (!user) return;
        setUpdatingMembership(true);
        const { error } = await supabase.from("users").update({ church_id: nextChurchId }).eq("id", user.id);
        setUpdatingMembership(false);
        if (error) {
            console.error("Error updating church membership:", error);
            toastError("Couldn't update your church, please try again.");
            return;
        }
        setUser((prev) => (prev ? { ...prev, church_id: nextChurchId ?? undefined } : prev));
        toastSuccess(nextChurchId ? "Welcome to your new church!" : "You left the church.");
    };

    const onMembershipPress = () => {
        if (!church) return;
        if (isMember)
            Alert.alert(`Leave ${church.name}?`, "You'll stop seeing its feed.", [
                { text: "Cancel", style: "cancel" },
                { text: "Leave", style: "destructive", onPress: () => setMembership(null) },
            ]);
        else if (user?.church_id != null)
            Alert.alert(
                `Switch to ${church.name}?`,
                `You'll leave ${currentChurch?.name ?? "your current church"}. You can only be a member of one church.`,
                [
                    { text: "Cancel", style: "cancel" },
                    { text: "Switch", onPress: () => setMembership(church.id) },
                ]
            );
        else setMembership(church.id);
    };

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
        <View className="gap-[12.5vh] !justify-start !px-[5%]" style={GlobalStyles.container}>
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
                    disabled={savingFavorite}
                    onPress={async () => {
                        const wasFavorite = !!isFavorite;
                        const current = user.favorites ?? [];
                        const favorites = wasFavorite
                            ? current.filter((favorite) => favorite !== church.id)
                            : [...current.filter((favorite) => favorite !== church.id), church.id];
                        // optimistic update, rolled back if the write fails
                        setIsFavorite(!wasFavorite);
                        setSavingFavorite(true);
                        const { error } = await supabase.from("users").update({ favorites }).eq("id", user.id);
                        setSavingFavorite(false);
                        if (error) {
                            console.error("Error updating favorites:", error);
                            setIsFavorite(wasFavorite);
                            toastError("Couldn't update favorites, please try again.");
                            return;
                        }
                        // keep the shared user in sync so the next toggle starts from the saved list
                        setUser((prev) => (prev ? { ...prev, favorites } : prev));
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
            <ScrollView className="w-full h-[60vh]" contentContainerClassName="flex flex-col items-center gap-4 pb-16">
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
                    className="bg-white px-[5%] py-[2.5%] rounded-2xl flex-row items-center justify-center"
                    onPress={() => {
                        openMaps();
                    }}
                >
                    <Text className="text-2xl font-semibold">Get Directions</Text>
                    <MaterialIcons name="directions" size={30} color="black" />
                </TouchableOpacity>
                <TouchableOpacity
                    className="px-[5%] py-[2.5%] rounded-2xl flex-row items-center justify-center min-w-[60%]"
                    style={{ backgroundColor: isMember ? colorSet.neutral11 : colorSet.primary4 }}
                    onPress={onMembershipPress}
                    disabled={updatingMembership}
                >
                    {updatingMembership ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-xl font-semibold text-white">
                            {isMember ? "Member ✓  ·  Leave" : "Join this church"}
                        </Text>
                    )}
                </TouchableOpacity>
                {isAdmin && (
                    <TouchableOpacity
                        className="px-[5%] py-[2.5%] rounded-2xl flex-row items-center justify-center gap-2"
                        style={{ backgroundColor: colorSet.neutral11 }}
                        onPress={() =>
                            router.push({ pathname: "/church-admin/[churchId]", params: { churchId: church.id } })
                        }
                    >
                        <Ionicons name="settings-outline" size={20} color="white" />
                        <Text className="text-lg text-white">Manage church</Text>
                    </TouchableOpacity>
                )}
                <InfoSection title="About" body={church.description} />
                <InfoSection title="Service times" body={church.service_times} />
                {church.website ? (
                    <TouchableOpacity
                        onPress={() =>
                            Linking.openURL(/^https?:\/\//i.test(church.website!) ? church.website! : `https://${church.website}`)
                        }
                    >
                        <Text className="text-lg underline" style={{ color: colorSet.blue6 }}>
                            {church.website}
                        </Text>
                    </TouchableOpacity>
                ) : null}
                {church.phone ? (
                    <TouchableOpacity onPress={() => Linking.openURL(`tel:${church.phone!.replace(/[^\d+]/g, "")}`)}>
                        <Text className="text-lg underline" style={{ color: colorSet.blue6 }}>
                            {church.phone}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </ScrollView>
        </View>
    );
}

function InfoSection({ title, body }: { title: string; body?: string | null }) {
    if (!body) return null;
    return (
        <View className="w-full gap-1 px-2">
            <Text className="text-white text-xl font-semibold">{title}</Text>
            <Text className="text-secondary6 text-base">{body}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    text: {
        fontSize: 28,
        fontWeight: "600",
        color: "white",
        textAlign: "center",
    },
});
