import React, { useCallback, useContext, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PersonRow from "@/components/profile/PersonRow";
import { Friend, fetchFriends } from "@/components/profile/friends";

// A user's friends. The database only returns this for accounts you're allowed to view, and leaves
// out private accounts you can't see.
export default function FriendsList() {
    const { userId } = useLocalSearchParams<{ userId: string }>();
    const { user } = useContext(AuthContext);
    const [friends, setFriends] = useState<Friend[]>([]);
    const [loading, setLoading] = useState(true);
    const [unavailable, setUnavailable] = useState<string | null>(null);

    const isMe = userId === user?.id;

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            fetchFriends(userId)
                .then((rows) => {
                    if (cancelled) return;
                    setFriends(rows);
                    setUnavailable(null);
                })
                .catch((e: { message?: string }) => {
                    if (!cancelled) setUnavailable(e?.message || "Couldn't load friends.");
                })
                .finally(() => {
                    if (!cancelled) setLoading(false);
                });
            return () => {
                cancelled = true;
            };
        }, [userId])
    );

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader
                currentPage={isMe ? "My Friends" : "Friends"}
                right={
                    isMe
                        ? {
                              icon: <Ionicons name="person-add-outline" size={22} color="white" />,
                              onPress: () => router.push("/friend-requests"),
                              accessibilityLabel: "Friend requests",
                          }
                        : undefined
                }
            />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : unavailable ? (
                <Text className="text-white text-xl text-center mt-[30vh] px-8">{unavailable}</Text>
            ) : friends.length === 0 ? (
                <View className="items-center mt-[30vh] gap-4 px-8">
                    <Text className="text-white text-xl text-center">No friends yet</Text>
                    {isMe && (
                        <TouchableOpacity onPress={() => router.push("/people")}>
                            <Text className="text-secondary6 underline">Find people you may know</Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                    {friends.map((friend) => (
                        <PersonRow
                            key={friend.id}
                            person={friend}
                            subtitle={friend.id === user?.id ? "You" : !isMe && friend.is_my_friend ? "Your friend" : undefined}
                        />
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
