import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PersonRow, { PillButton } from "@/components/profile/PersonRow";
import { toastError } from "@/components/GlobalFunctions";
import {
    FriendRequest,
    acceptFriendRequest,
    cancelFriendRequest,
    declineFriendRequest,
    fetchFriendRequests,
} from "@/components/profile/friends";

// Friend requests you've received (accept / decline) and sent (cancel)
export default function FriendRequests() {
    const [requests, setRequests] = useState<FriendRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [working, setWorking] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            fetchFriendRequests()
                .then((rows) => !cancelled && setRequests(rows))
                .catch(() => !cancelled && toastError("Couldn't load friend requests."))
                .finally(() => !cancelled && setLoading(false));
            return () => {
                cancelled = true;
            };
        }, [])
    );

    const act = async (personId: string, action: (id: string) => Promise<void>) => {
        setWorking(personId);
        try {
            await action(personId);
            setRequests((prev) => prev.filter((r) => r.id !== personId));
        } catch (e) {
            toastError((e as { message?: string })?.message || "Couldn't update, please try again.");
        } finally {
            setWorking(null);
        }
    };

    const incoming = requests.filter((r) => r.direction === "incoming");
    const outgoing = requests.filter((r) => r.direction === "outgoing");

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Friend Requests" />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : requests.length === 0 ? (
                <Text className="text-white text-xl text-center mt-[30vh]">No friend requests</Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                    {incoming.length > 0 && <Text className="text-secondary6 text-sm uppercase">Received</Text>}
                    {incoming.map((request) => (
                        <PersonRow key={request.id} person={request}>
                            {working === request.id ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <>
                                    <PillButton
                                        label="Accept"
                                        primary
                                        disabled={working !== null}
                                        onPress={() => act(request.id, acceptFriendRequest)}
                                    />
                                    <PillButton
                                        label="Decline"
                                        disabled={working !== null}
                                        onPress={() => act(request.id, declineFriendRequest)}
                                    />
                                </>
                            )}
                        </PersonRow>
                    ))}
                    {outgoing.length > 0 && <Text className="text-secondary6 text-sm uppercase mt-4">Sent</Text>}
                    {outgoing.map((request) => (
                        <PersonRow key={request.id} person={request}>
                            {working === request.id ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <PillButton
                                    label="Cancel"
                                    disabled={working !== null}
                                    onPress={() => act(request.id, cancelFriendRequest)}
                                />
                            )}
                        </PersonRow>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
