import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { ChurchThumbnail } from "@/components/maps/ChurchCard";
import { colorSet } from "@/components/GlobalStyles";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import FormButton from "@/components/FormButton";
import EventCard from "@/components/church/EventCard";
import { ChurchEvent, getUpcomingEvents } from "@/components/church/events";

export default function ChurchDetails() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { user, updateUser, refreshUser } = useContext(AuthContext);
    const [church, setChurch] = useState<Church | null>(null);
    const [notFound, setNotFound] = useState(false);
    const [savingMembership, setSavingMembership] = useState(false);
    const [events, setEvents] = useState<ChurchEvent[]>([]);
    const [claimStatus, setClaimStatus] = useState<"pending" | "approved" | "rejected" | null>(null);

    // Reload on focus to pick up edits from the manage screen and claims filed or approved since.
    useFocusEffect(
        useCallback(() => {
            supabase
                .from("churches")
                .select("*")
                .eq("id", churchId)
                .maybeSingle()
                .then(({ data, error }) => {
                    if (error || !data) setNotFound(true);
                    else setChurch(data as Church);
                });
            getUpcomingEvents(churchId, 5)
                .then(setEvents)
                .catch(() => {});
            supabase
                .from("church_claims")
                .select("status")
                .eq("church_id", churchId)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle()
                .then(({ data }) => setClaimStatus(data?.status ?? null));
        }, [churchId])
    );

    const isAdmin = !!user?.admin_church_ids.includes(churchId);
    // An approval happens in the dashboard, so the cached profile doesn't know about it yet.
    useEffect(() => {
        if (claimStatus === "approved" && !isAdmin) refreshUser();
    }, [claimStatus, isAdmin]);

    if (!user) return null;
    const isFavorite = user.favorites.includes(churchId);
    const isMember = user.church_id === churchId;

    const toggleFavorite = async () => {
        const favorites = isFavorite ? user.favorites.filter((f) => f !== churchId) : [...user.favorites, churchId];
        updateUser({ favorites });
        const { error } = await supabase.from("users").update({ favorites }).eq("id", user.id);
        if (error) {
            updateUser({ favorites: user.favorites });
            toastError("Couldn't update your saved churches.");
        }
    };

    const setMembership = async (newChurchId: number | null) => {
        setSavingMembership(true);
        const { error } = await supabase.from("users").update({ church_id: newChurchId }).eq("id", user.id);
        setSavingMembership(false);
        // The database raises readable messages (e.g. "You can't join this church." for a ban); show those.
        if (error) return toastError(error.code === "P0001" || /join this church/i.test(error.message) ? error.message : "Couldn't update your church.");
        updateUser({ church_id: newChurchId });
        toastSuccess(newChurchId ? `Welcome to ${church?.name}!` : "You left this church.");
    };

    const confirmJoin = () => {
        if (!user.church_id) return setMembership(churchId);
        Alert.alert("Switch churches?", "You can only belong to one church at a time. Your feed will switch to this church.", [
            { text: "Cancel", style: "cancel" },
            { text: "Switch", onPress: () => setMembership(churchId) },
        ]);
    };

    const openDirections = () => {
        if (!church) return;
        const query = encodeURIComponent(church.name);
        Linking.openURL(`https://maps.apple.com/?daddr=${church.lat},${church.lng}&q=${query}&dirflg=d`);
    };

    return (
        <>
            <Stack.Screen
                options={{
                    headerRight: () => (
                        <TouchableOpacity
                            onPress={toggleFavorite}
                            accessibilityLabel={isFavorite ? "Remove from saved churches" : "Save church"}
                            hitSlop={12}
                        >
                            <Ionicons name={isFavorite ? "star" : "star-outline"} size={26} color="#FFD700" />
                        </TouchableOpacity>
                    ),
                }}
            />
            {notFound ? (
                <View className="flex-1 items-center justify-center bg-primary1 px-8">
                    <Text className="text-white text-lg text-center">This church couldn't be found.</Text>
                </View>
            ) : !church ? (
                <View className="flex-1 items-center justify-center bg-primary1">
                    <ActivityIndicator size="large" color={colorSet.white} />
                </View>
            ) : (
                <ScrollView className="bg-primary1" contentContainerClassName="items-center px-6 pb-12 pt-4 gap-3">
                    <ChurchThumbnail church={church} size={120} />
                    <Text className="text-white text-3xl font-semibold text-center mt-2">{church.name}</Text>
                    {church.verified && (
                        <View className="flex-row items-center gap-1 rounded-full bg-neutral11 px-3 py-1">
                            <Ionicons name="checkmark-circle" size={16} color={colorSet.cyan6} />
                            <Text className="text-white text-sm">Verified church</Text>
                        </View>
                    )}
                    {church.denomination && (
                        <Text className="text-secondary6 text-base capitalize">{church.denomination.replace(/_/g, " ")}</Text>
                    )}
                    {church.formatted_address && (
                        <Text className="text-secondary6 text-base text-center">{church.formatted_address}</Text>
                    )}

                    <View className="flex-row gap-3 mt-4">
                        <ActionButton icon="navigate" label="Directions" onPress={openDirections} />
                        {church.phone && (
                            <ActionButton
                                icon="call"
                                label="Call"
                                onPress={() => Linking.openURL(`tel:${church.phone!.replace(/[^\d+]/g, "")}`)}
                            />
                        )}
                        {church.website && (
                            <ActionButton icon="globe-outline" label="Website" onPress={() =>
                                    Linking.openURL(/^https?:\/\//.test(church.website!) ? church.website! : `https://${church.website}`)
                                } />
                        )}
                    </View>

                    {(church.service_times || church.about) && (
                        <View className="w-full rounded-2xl bg-neutral11 p-4 gap-3 mt-4">
                            {church.service_times && (
                                <View className="gap-1">
                                    <Text className="text-secondary6 text-xs font-semibold uppercase tracking-wider">
                                        Service Times
                                    </Text>
                                    <Text className="text-white text-base">{church.service_times}</Text>
                                </View>
                            )}
                            {church.about && (
                                <View className="gap-1">
                                    <Text className="text-secondary6 text-xs font-semibold uppercase tracking-wider">About</Text>
                                    <Text className="text-white text-base leading-6">{church.about}</Text>
                                </View>
                            )}
                        </View>
                    )}

                    {events.length > 0 && (
                        <View className="w-full gap-3 mt-4">
                            <Text className="text-secondary6 text-xs font-semibold uppercase tracking-wider">
                                Upcoming Events
                            </Text>
                            {events.map((event) => (
                                <EventCard key={event.id} event={event} />
                            ))}
                        </View>
                    )}

                    <View className="w-full items-center mt-6">
                        {isAdmin && (
                            <FormButton
                                buttonTitle="Manage Church"
                                style={{ marginBottom: 24 }}
                                onPress={() => router.push({ pathname: "/church/[id]/manage", params: { id: churchId } })}
                            />
                        )}
                        {isMember ? (
                            <>
                                <Text className="text-white text-base mb-1">
                                    <Ionicons name="checkmark-circle" size={16} color={colorSet.cyan6} /> This is your church
                                </Text>
                                <FormButton buttonTitle="Open Church Feed" onPress={() => router.navigate("/feed")} />
                                <FormButton
                                    buttonTitle="Leave Church"
                                    loading={savingMembership}
                                    style={{ backgroundColor: colorSet.neutral11 }}
                                    onPress={() =>
                                        Alert.alert("Leave this church?", "You'll stop seeing its feed.", [
                                            { text: "Cancel", style: "cancel" },
                                            { text: "Leave", style: "destructive", onPress: () => setMembership(null) },
                                        ])
                                    }
                                />
                            </>
                        ) : (
                            <FormButton buttonTitle="Make This My Church" loading={savingMembership} onPress={confirmJoin} />
                        )}
                        {!isAdmin && claimStatus === "pending" && (
                            <Text className="text-secondary6 text-sm text-center mt-6">
                                Your request to manage this church is being reviewed. We'll contact you soon.
                            </Text>
                        )}
                        {!isAdmin && !church.verified && claimStatus !== "pending" && (
                            <TouchableOpacity
                                className="mt-6"
                                onPress={() => router.push({ pathname: "/church/[id]/claim", params: { id: churchId } })}
                            >
                                <Text className="text-secondary6 text-sm text-center">
                                    Are you on staff here? <Text className="text-accent1">Claim this church</Text>
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </ScrollView>
            )}
        </>
    );
}

function ActionButton({
    icon,
    label,
    onPress,
}: {
    icon: React.ComponentProps<typeof Ionicons>["name"];
    label: string;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            onPress={onPress}
            accessibilityRole="button"
            className="items-center justify-center rounded-2xl bg-neutral11 w-24 py-3 gap-1"
        >
            <Ionicons name={icon} size={24} color={colorSet.white} />
            <Text className="text-white text-sm">{label}</Text>
        </TouchableOpacity>
    );
}
