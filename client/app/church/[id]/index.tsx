import { useCallback, useContext, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Path, Svg } from "react-native-svg";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import {
    churchPhotoUrl,
    confirmAction,
    distanceMiles,
    errorMessage,
    formatMiles,
    openDirections,
    openExternal,
    toastError,
    toastSuccess,
} from "@/components/GlobalFunctions";
import {
    countMembers,
    fetchChurch,
    fetchMyClaim,
    hasOwner,
    joinChurch,
    leaveChurch,
    listEvents,
    setFavorites,
} from "@/components/data/churches";
import { Church, ChurchClaim, ChurchEvent } from "@/components/types";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import EventCard from "@/components/church/EventCard";

export default function ChurchDetails() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { user, setUser, churches, setChurches, membership, refreshMembership, location } = useContext(AuthContext);
    const { width } = useWindowDimensions();
    const [church, setChurch] = useState<Church | null>(churches.find((c) => c.id === churchId) ?? null);
    const [memberCount, setMemberCount] = useState<number | null>(null);
    const [events, setEvents] = useState<ChurchEvent[]>([]);
    const [owned, setOwned] = useState(true);
    const [claim, setClaim] = useState<ChurchClaim | null>(null);
    const [loading, setLoading] = useState(!church);
    const [busy, setBusy] = useState(false);

    const isFavorite = !!user?.favorites?.includes(churchId);
    const isHere = membership?.church_id === churchId;
    const isMember = isHere && membership?.status === "active";
    const isPending = isHere && membership?.status === "pending";
    const isAdmin = isMember && (membership?.role === "admin" || membership?.role === "owner");

    const load = useCallback(async () => {
        if (!user || !churchId) return;
        try {
            const [fresh, count, upcoming, ownerExists, myClaim] = await Promise.all([
                fetchChurch(churchId),
                countMembers(churchId),
                listEvents(churchId),
                hasOwner(churchId),
                fetchMyClaim(churchId, user.id).catch(() => null),
            ]);
            if (fresh) {
                setChurch(fresh);
                setChurches((prev) => prev.map((c) => (c.id === fresh.id ? fresh : c)));
            }
            setMemberCount(count);
            setEvents(upcoming);
            setOwned(ownerExists);
            setClaim(myClaim);
        } catch (e) {
            console.error("Error loading church:", e);
        } finally {
            setLoading(false);
        }
        refreshMembership();
    }, [churchId, user?.id]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    const toggleFavorite = async () => {
        if (!user) return;
        const previous = user.favorites ?? [];
        const next = isFavorite ? previous.filter((favorite) => favorite !== churchId) : [...previous, churchId];
        setUser({ ...user, favorites: next });
        try {
            await setFavorites(user.id, next);
        } catch (e) {
            setUser({ ...user, favorites: previous });
            toastError(errorMessage(e));
        }
    };

    const join = async () => {
        if (!church) return;
        if (membership && !isHere) {
            const current = churches.find((c) => c.id === membership.church_id);
            const ok = await confirmAction(
                "Switch churches?",
                `You'll leave ${current?.name ?? "your current church"} and join ${church.name}.`,
                { confirmText: "Switch" }
            );
            if (!ok) return;
        }
        setBusy(true);
        try {
            const status = await joinChurch(church.id);
            toastSuccess(status === "active" ? `Welcome to ${church.name}!` : "Request sent to the church admins");
            await load();
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const leave = async () => {
        if (!church) return;
        const ok = await confirmAction(
            isPending ? "Cancel your request?" : `Leave ${church.name}?`,
            isPending ? "" : "You'll lose access to the church feed and chat.",
            { confirmText: isPending ? "Cancel request" : "Leave", destructive: true }
        );
        if (!ok) return;
        setBusy(true);
        try {
            await leaveChurch();
            await load();
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    if (!user || loading)
        return (
            <View className="flex-1 bg-primary1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );

    if (!church)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Church" />
                <EmptyState icon="business-outline" title="Church not found" />
            </View>
        );

    const distance = location ? distanceMiles(location, { latitude: church.lat, longitude: church.lng }) : null;
    const contacts = [
        church.website && {
            icon: "globe-outline" as const,
            label: church.website,
            onPress: () => openExternal(church.website!),
        },
        church.phone && {
            icon: "call-outline" as const,
            label: church.phone,
            onPress: () => openExternal(`tel:${church.phone}`),
        },
        church.email && {
            icon: "mail-outline" as const,
            label: church.email,
            onPress: () => openExternal(`mailto:${church.email}`),
        },
    ].filter(Boolean) as {
        icon: "globe-outline" | "call-outline" | "mail-outline";
        label: string;
        onPress: () => void;
    }[];

    return (
        <View className="flex-1 bg-primary1">
            <ScreenHeader
                title=""
                right={
                    <TouchableOpacity
                        onPress={toggleFavorite}
                        accessibilityLabel={isFavorite ? "Remove from favorites" : "Add to favorites"}
                        style={{ padding: 4 }}
                    >
                        <Svg width="40" height="40" viewBox="-5 -5 60 60">
                            <Path
                                d="M25 2.5l7.5 15 16.5 2.5-12 11.5 3 17.5-15.5-8.5-15.5 8.5 3-17.5-12-11.5 16.5-2.5z"
                                stroke="yellow"
                                strokeWidth={4}
                                fill={isFavorite ? "yellow" : "none"}
                            />
                        </Svg>
                    </TouchableOpacity>
                }
            />
            <ScrollView
                contentContainerStyle={{ paddingBottom: 48, maxWidth: 720, width: "100%", alignSelf: "center" }}
            >
                <View className="px-5 items-center">
                    <Image
                        source={{ uri: churchPhotoUrl(church, 800) }}
                        style={{
                            width: "100%",
                            height: Math.min(width * 0.55, 320),
                            borderRadius: 20,
                            backgroundColor: colorSet.neutral11,
                        }}
                        resizeMode={church.photo_name ? "cover" : "center"}
                    />
                    <Text className="text-white text-3xl font-bold text-center mt-5">{church.name}</Text>
                    {church.denomination && (
                        <Text className="text-secondary6 text-base mt-1 text-center">{church.denomination}</Text>
                    )}
                    <TouchableOpacity onPress={() => openDirections(church)}>
                        <Text className="text-accent1 text-base text-center mt-2 underline">
                            {church.formatted_address}
                        </Text>
                    </TouchableOpacity>
                    <Text className="text-secondary6 text-sm mt-2">
                        {[
                            memberCount !== null && `${memberCount} ${memberCount === 1 ? "member" : "members"}`,
                            distance !== null && `${formatMiles(distance)} away`,
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </Text>
                </View>

                <View className="flex-row flex-wrap gap-3 px-5 mt-6 justify-center">
                    <Button
                        title="Directions"
                        icon="navigate"
                        variant="secondary"
                        onPress={() => openDirections(church)}
                    />
                    {isMember ? (
                        <Button title="Member" icon="checkmark-circle" variant="ghost" onPress={leave} loading={busy} />
                    ) : isPending ? (
                        <Button title="Requested" icon="time-outline" variant="ghost" onPress={leave} loading={busy} />
                    ) : (
                        <Button
                            title={church.join_policy === "approval" ? "Request to join" : "Join church"}
                            icon="add-circle"
                            onPress={join}
                            loading={busy}
                        />
                    )}
                    {isMember && (
                        <Button
                            title="Chat"
                            icon="chatbubbles"
                            variant="secondary"
                            onPress={() => router.push(`/church/${church.id}/chat`)}
                        />
                    )}
                </View>

                {isAdmin && (
                    <TouchableOpacity
                        className="mx-5 mt-5 rounded-2xl p-4 flex-row items-center gap-3"
                        style={{ backgroundColor: colorSet.neutral11, borderWidth: 1, borderColor: colorSet.primary4 }}
                        onPress={() => router.push(`/church/${church.id}/manage`)}
                    >
                        <Ionicons name="shield-checkmark" size={26} color={colorSet.primary4} />
                        <View className="flex-1">
                            <Text className="text-white text-base font-semibold">Manage this church</Text>
                            <Text className="text-secondary6 text-sm">Profile, members, events and announcements</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={colorSet.secondary6} />
                    </TouchableOpacity>
                )}

                {(church.description || church.service_times || contacts.length > 0) && (
                    <View className="mx-5 mt-6 bg-neutral11 rounded-2xl p-5 gap-4">
                        {church.description && (
                            <View>
                                <Text className="text-white text-lg font-semibold mb-1">About</Text>
                                <Text className="text-secondary6 text-base leading-6">{church.description}</Text>
                            </View>
                        )}
                        {church.service_times && (
                            <View>
                                <Text className="text-white text-lg font-semibold mb-1">Service times</Text>
                                <Text className="text-secondary6 text-base leading-6">{church.service_times}</Text>
                            </View>
                        )}
                        {contacts.map((c) => (
                            <TouchableOpacity key={c.label} className="flex-row items-center gap-3" onPress={c.onPress}>
                                <Ionicons name={c.icon} size={20} color={colorSet.secondary6} />
                                <Text className="text-accent1 text-base flex-1" numberOfLines={1}>
                                    {c.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                <View className="mx-5 mt-6">
                    <Text className="text-white text-lg font-semibold mb-3">Upcoming events</Text>
                    {events.length === 0 ? (
                        <Text className="text-secondary6">No upcoming events.</Text>
                    ) : (
                        events.map((event) => <EventCard key={event.id} event={event} />)
                    )}
                </View>

                {!owned && !isAdmin && (
                    <View className="mx-5 mt-8 items-center">
                        {claim?.status === "pending" ? (
                            <Text className="text-secondary6 text-center">
                                Your request to manage this church is being reviewed.
                            </Text>
                        ) : (
                            <TouchableOpacity onPress={() => router.push(`/church/${church.id}/claim`)}>
                                <Text className="text-secondary6 text-center">
                                    Do you lead this church?{" "}
                                    <Text className="text-accent1 font-semibold">Claim it</Text>
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}
