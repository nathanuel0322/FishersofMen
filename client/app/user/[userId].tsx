import React, { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Entypo from "@expo/vector-icons/Entypo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { Profile, fetchProfile } from "@/components/profile/profiles";
import { supabase } from "@/supabase";
import { useReport } from "@/components/ReportModal";
import {
    acceptFriendRequest,
    cancelFriendRequest,
    declineFriendRequest,
    removeFriend,
    sendFriendRequest,
} from "@/components/profile/friends";

export default function UserProfile() {
    const { userId } = useLocalSearchParams<{ userId: string }>();
    const { user, setUser } = useContext(AuthContext);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [friendBusy, setFriendBusy] = useState(false);
    const { openReport, reportModal } = useReport();

    const isMe = userId === user?.id;

    const load = useCallback(async () => {
        try {
            setProfile(await fetchProfile(userId));
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [userId]);

    useEffect(() => {
        if (isMe) {
            router.replace("/(tabs)/profile");
            return;
        }
        load().finally(() => setLoading(false));
    }, [isMe, load]);

    const follow = async () => {
        if (!user || !profile) return;
        setBusy(true);
        // the database decides the status: 'pending' for private accounts, otherwise 'accepted'
        const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: profile.id });
        if (error && error.code !== "23505") {
            console.error("Error following:", error);
            toastError(error.message || "Couldn't follow, please try again.");
        }
        await load();
        setBusy(false);
    };

    const unfollow = async () => {
        if (!user || !profile) return;
        setBusy(true);
        const { error } = await supabase
            .from("follows")
            .delete()
            .eq("follower_id", user.id)
            .eq("following_id", profile.id);
        if (error) {
            console.error("Error unfollowing:", error);
            toastError("Couldn't update, please try again.");
        }
        await load();
        setBusy(false);
    };

    const onFollowPress = () => {
        if (!profile) return;
        if (profile.follow_status === "accepted")
            Alert.alert(`Unfollow ${profile.username ?? "this user"}?`, undefined, [
                { text: "Cancel", style: "cancel" },
                { text: "Unfollow", style: "destructive", onPress: unfollow },
            ]);
        else if (profile.follow_status === "pending") unfollow(); // cancel the request
        else follow();
    };

    const runFriendAction = async (action: () => Promise<unknown>, failure: string) => {
        setFriendBusy(true);
        try {
            await action();
        } catch (e) {
            toastError((e as { message?: string })?.message || failure);
        }
        await load();
        setFriendBusy(false);
    };

    const name = profile?.username ?? "this user";

    const onFriendPress = () => {
        if (!profile) return;
        switch (profile.friend_status) {
            case "friends":
                Alert.alert(`Remove ${name} as a friend?`, undefined, [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Unfriend",
                        style: "destructive",
                        onPress: () => runFriendAction(() => removeFriend(profile.id), "Couldn't unfriend, please try again."),
                    },
                ]);
                break;
            case "request_sent":
                Alert.alert("Cancel friend request?", undefined, [
                    { text: "Keep", style: "cancel" },
                    {
                        text: "Cancel request",
                        style: "destructive",
                        onPress: () =>
                            runFriendAction(() => cancelFriendRequest(profile.id), "Couldn't cancel, please try again."),
                    },
                ]);
                break;
            case "request_received":
                runFriendAction(() => acceptFriendRequest(profile.id), "Couldn't accept, please try again.");
                break;
            default:
                runFriendAction(async () => {
                    const status = await sendFriendRequest(profile.id);
                    toastSuccess(status === "friends" ? "You're now friends." : "Friend request sent.");
                }, "Couldn't send the request, please try again.");
        }
    };

    const confirmBlock = () => {
        if (!profile) return;
        Alert.alert(
            `Block ${profile.username ?? "this user"}?`,
            "They won't be able to see your profile, follow you or add you as a friend, and you won't see their posts. Any friendship between you is removed. You can unblock them in Settings > Privacy.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Block",
                    style: "destructive",
                    onPress: async () => {
                        const { error } = await supabase.rpc("block_user", { target: profile.id });
                        if (error) {
                            console.error("Error blocking:", error);
                            toastError("Couldn't block, please try again.");
                            return;
                        }
                        setUser((prev) =>
                            prev ? { ...prev, blocked: [...(prev.blocked ?? []).filter((id) => id !== profile.id), profile.id] } : prev
                        );
                        toastSuccess("Blocked.");
                        router.back();
                    },
                },
            ]
        );
    };

    if (loading || isMe)
        return (
            <View className="flex-1 bg-primary1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );

    if (!profile)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Profile" />
                <Text className="text-white text-xl text-center mt-[30vh] px-8">
                    {failed ? "Couldn't load this profile." : "This account isn't available."}
                </Text>
            </View>
        );

    const followLabel =
        profile.follow_status === "accepted" ? "Following" : profile.follow_status === "pending" ? "Requested" : "Follow";
    const friendLabel =
        profile.friend_status === "friends"
            ? "Friends"
            : profile.friend_status === "request_sent"
              ? "Request sent"
              : profile.friend_status === "request_received"
                ? "Accept request"
                : "Add friend";
    const friendsCount = profile.friends_count;

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader
                currentPage={profile.username ? `@${profile.username}` : "Profile"}
                right={{
                    icon: <Entypo name="dots-three-horizontal" size={20} color="white" />,
                    onPress: () =>
                        Alert.alert(profile.username ?? "Options", undefined, [
                            { text: "Block", style: "destructive", onPress: confirmBlock },
                            {
                                text: "Report",
                                onPress: () => openReport({ type: "user", id: profile.id, label: profile.username ?? "account" }),
                            },
                            { text: "Cancel", style: "cancel" },
                        ]),
                    accessibilityLabel: "More options",
                }}
            />
            <ScrollView contentContainerClassName="pb-32">
                <View className="h-36 w-full" style={{ backgroundColor: colorSet.neutral11 }}>
                    {profile.coverurl && <Image source={{ uri: profile.coverurl }} className="w-full h-full" />}
                </View>
                <View className="items-center -mt-14 px-6 gap-3">
                    <Avatar uri={profile.imgurl} size={112} radius={16} />
                    <View className="items-center">
                        <Text className="text-white text-2xl">{profile.name || profile.username}</Text>
                        {profile.name && profile.username && (
                            <Text className="text-secondary6">@{profile.username}</Text>
                        )}
                    </View>
                    <View className="flex-row gap-10">
                        <Stat value={profile.followers_count} label="Followers" />
                        <Stat value={profile.following_count} label="Following" />
                        {friendsCount !== null && (
                            <TouchableOpacity
                                onPress={() =>
                                    router.push({ pathname: "/friends/[userId]", params: { userId: profile.id } })
                                }
                                accessibilityLabel="Friends"
                            >
                                <Stat value={friendsCount} label="Friends" />
                            </TouchableOpacity>
                        )}
                    </View>
                    {!!profile.mutual_friends_count && (
                        <Text className="text-secondary6 text-sm">
                            {profile.mutual_friends_count} mutual friend{profile.mutual_friends_count === 1 ? "" : "s"}
                        </Text>
                    )}
                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            className="rounded-xl px-6 py-2 min-w-[130px] items-center"
                            style={{
                                backgroundColor: profile.follow_status ? colorSet.neutral11 : colorSet.primary4,
                                opacity: busy ? 0.6 : 1,
                            }}
                            onPress={onFollowPress}
                            disabled={busy}
                        >
                            {busy ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <Text className="text-white text-base font-semibold">{followLabel}</Text>
                            )}
                        </TouchableOpacity>
                        <TouchableOpacity
                            className="rounded-xl px-6 py-2 min-w-[130px] items-center flex-row justify-center gap-2"
                            style={{
                                backgroundColor:
                                    profile.friend_status === "friends" || profile.friend_status === "request_sent"
                                        ? colorSet.neutral11
                                        : colorSet.primary4,
                                opacity: friendBusy ? 0.6 : 1,
                            }}
                            onPress={onFriendPress}
                            disabled={friendBusy}
                            accessibilityLabel={friendLabel}
                        >
                            {friendBusy ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <>
                                    <Ionicons
                                        name={profile.friend_status === "friends" ? "people" : "person-add-outline"}
                                        size={16}
                                        color="white"
                                    />
                                    <Text className="text-white text-base font-semibold">{friendLabel}</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                    {profile.friend_status === "request_received" && !friendBusy && (
                        <TouchableOpacity
                            onPress={() =>
                                runFriendAction(
                                    () => declineFriendRequest(profile.id),
                                    "Couldn't decline, please try again."
                                )
                            }
                        >
                            <Text className="text-secondary6 underline">Decline friend request</Text>
                        </TouchableOpacity>
                    )}
                    {profile.can_view ? (
                        <View className="w-full gap-4 mt-2">
                            {profile.bio ? <Text className="text-white text-center text-base">{profile.bio}</Text> : null}
                            {profile.church && (
                                <TouchableOpacity
                                    className="flex-row items-center justify-center gap-2"
                                    onPress={() =>
                                        router.push({
                                            pathname: "/(tabs)/church-details",
                                            params: { churchId: profile.church!.id },
                                        })
                                    }
                                >
                                    <Ionicons name="business-outline" size={18} color={colorSet.secondary6} />
                                    <Text className="text-secondary6 text-base underline">{profile.church.name}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : (
                        <View className="items-center gap-2 mt-6">
                            <Ionicons name="lock-closed-outline" size={32} color={colorSet.secondary6} />
                            <Text className="text-white text-lg">This account is private</Text>
                            <Text className="text-secondary6 text-center">
                                Follow or add this account as a friend to see their bio, church and friends once
                                they accept.
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
            {reportModal}
        </View>
    );
}

function Stat({ value, label }: { value: number; label: string }) {
    return (
        <View className="items-center">
            <Text className="text-white text-xl">{value}</Text>
            <Text className="text-secondary6 text-xs">{label}</Text>
        </View>
    );
}
