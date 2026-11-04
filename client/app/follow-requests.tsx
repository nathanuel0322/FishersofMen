import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import { PostAuthor } from "@/components/feed/posts";
import { supabase } from "@/supabase";

interface FollowRequest {
    follower_id: string;
    created_at: string;
    follower: PostAuthor | null;
}

export default function FollowRequests() {
    const { user } = useContext(AuthContext);
    const [requests, setRequests] = useState<FollowRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [working, setWorking] = useState<string | null>(null);

    useEffect(() => {
        if (!user) return;
        (async () => {
            const { data, error } = await supabase
                .from("follows")
                .select("follower_id, created_at, follower:users!follows_follower_id_fkey(id, username, name, imgurl)")
                .eq("following_id", user.id)
                .eq("status", "pending")
                .order("created_at", { ascending: false });
            if (error) {
                console.error("Error loading follow requests:", error);
                toastError("Couldn't load follow requests.");
            }
            setRequests((data ?? []) as unknown as FollowRequest[]);
            setLoading(false);
        })();
    }, [user?.id]);

    const respond = async (followerId: string, accept: boolean) => {
        if (!user) return;
        setWorking(followerId);
        const match = supabase.from("follows");
        const { error } = accept
            ? await match.update({ status: "accepted" }).eq("follower_id", followerId).eq("following_id", user.id)
            : await match.delete().eq("follower_id", followerId).eq("following_id", user.id);
        setWorking(null);
        if (error) {
            console.error("Error responding to follow request:", error);
            toastError("Couldn't update, please try again.");
            return;
        }
        setRequests((prev) => prev.filter((r) => r.follower_id !== followerId));
    };

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Follow Requests" />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : requests.length === 0 ? (
                <Text className="text-white text-xl text-center mt-[30vh]">No pending requests</Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                    {requests.map((request) => (
                        <View key={request.follower_id} className="flex-row items-center gap-3">
                            <TouchableOpacity
                                className="flex-row items-center gap-3 flex-1"
                                onPress={() =>
                                    router.push({ pathname: "/user/[userId]", params: { userId: request.follower_id } })
                                }
                            >
                                <Avatar uri={request.follower?.imgurl} size={48} radius={12} />
                                <Text className="text-white text-base flex-1" numberOfLines={1}>
                                    {request.follower?.name || request.follower?.username || "Unknown user"}
                                </Text>
                            </TouchableOpacity>
                            {working === request.follower_id ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <>
                                    <TouchableOpacity
                                        className="rounded-xl px-3 py-2"
                                        style={{ backgroundColor: colorSet.primary4 }}
                                        onPress={() => respond(request.follower_id, true)}
                                    >
                                        <Text className="text-white font-semibold">Accept</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        className="rounded-xl px-3 py-2"
                                        style={{ backgroundColor: colorSet.neutral11 }}
                                        onPress={() => respond(request.follower_id, false)}
                                    >
                                        <Text className="text-white">Decline</Text>
                                    </TouchableOpacity>
                                </>
                            )}
                        </View>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
