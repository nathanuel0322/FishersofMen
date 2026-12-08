import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Redirect, Stack, router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import FormButton from "@/components/FormButton";
import ProfileHeader, { ProfileChurches, ProfileSummary, useFollowCounts } from "@/components/profile/ProfileHeader";
import { confirmBlock, report } from "@/components/feed/posts";
import { FollowStatus, followPerson, unfollowPerson } from "@/components/people/people";

export default function UserProfile() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useContext(AuthContext);
    const [profile, setProfile] = useState<ProfileSummary | null>(null);
    // False when the profile is private and the owner doesn't follow the viewer.
    const [visible, setVisible] = useState(true);
    const [status, setStatus] = useState<FollowStatus>("none");
    const [blocked, setBlocked] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const counts = useFollowCounts(id, status);

    useEffect(() => {
        if (!user || id === user.id) return;
        (async () => {
            const [full, basic, follow, block] = await Promise.all([
                supabase.from("users").select("*").eq("id", id).maybeSingle(),
                supabase.from("public_profiles").select("*").eq("id", id).maybeSingle(),
                supabase.from("follows").select("status").eq("follower_id", user.id).eq("following_id", id).maybeSingle(),
                supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", id),
            ]);
            setProfile((full.data ?? basic.data) as ProfileSummary | null);
            setVisible(!!full.data);
            setStatus((follow.data?.status as FollowStatus) ?? "none");
            setBlocked(!!block.data?.length);
            setLoading(false);
        })();
    }, [id, user?.id]);

    if (!user) return null;
    if (id === user.id) return <Redirect href="/profile" />;

    const toggleFollow = async () => {
        setSaving(true);
        try {
            if (status === "none") setStatus(await followPerson(id));
            else {
                await unfollowPerson(user.id, id);
                setStatus("none");
            }
        } catch (error) {
            console.warn(error);
            toastError("Couldn't update your follow.");
        } finally {
            setSaving(false);
        }
    };

    const unblock = async () => {
        const { error } = await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", id);
        if (error) return toastError("Couldn't unblock this user.");
        setBlocked(false);
        toastSuccess(`Unblocked @${profile?.username}.`);
    };

    const showMenu = () => {
        if (!profile) return;
        Alert.alert(`@${profile.username}`, undefined, [
            { text: "Report User", onPress: () => report({ reported_user_id: profile.id }) },
            blocked
                ? { text: "Unblock", onPress: unblock }
                : {
                      text: "Block",
                      style: "destructive",
                      onPress: () =>
                          confirmBlock(profile, () => {
                              setBlocked(true);
                              setStatus("none");
                          }),
                  },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    return (
        <>
            <Stack.Screen
                options={{
                    title: profile ? `@${profile.username}` : "",
                    headerRight: () => (
                        <TouchableOpacity onPress={showMenu} hitSlop={12} accessibilityLabel="More options">
                            <Ionicons name="ellipsis-horizontal" size={24} color={colorSet.white} />
                        </TouchableOpacity>
                    ),
                }}
            />
            {loading ? (
                <View className="flex-1 items-center justify-center bg-primary1">
                    <ActivityIndicator size="large" color={colorSet.white} />
                </View>
            ) : !profile ? (
                <View className="flex-1 items-center justify-center bg-primary1 px-8">
                    <Text className="text-white text-lg text-center">This account no longer exists.</Text>
                </View>
            ) : (
                <ScrollView className="bg-primary1" contentContainerClassName="pb-12">
                    <ProfileHeader profile={profile} counts={visible ? counts : undefined}>
                        {blocked ? (
                            <FormButton buttonTitle="Unblock" style={{ backgroundColor: colorSet.neutral11 }} onPress={unblock} />
                        ) : (
                            <FormButton
                                buttonTitle={status === "accepted" ? "Following" : status === "pending" ? "Requested" : "Follow"}
                                loading={saving}
                                style={status !== "none" ? { backgroundColor: colorSet.neutral11 } : undefined}
                                onPress={toggleFollow}
                            />
                        )}
                    </ProfileHeader>
                    {visible && (
                        <TouchableOpacity
                            onPress={() => router.push({ pathname: "/connections/[id]", params: { id, kind: "friends" } })}
                            className="flex-row items-center justify-center gap-2 mt-4"
                            accessibilityRole="button"
                        >
                            <Ionicons name="people-outline" size={18} color={colorSet.secondary6} />
                            <Text className="text-secondary6 text-sm">Friends</Text>
                        </TouchableOpacity>
                    )}
                    {visible ? (
                        <ProfileChurches profile={profile} />
                    ) : (
                        <View className="items-center mt-10 gap-2 px-8">
                            <Ionicons name="lock-closed-outline" size={36} color={colorSet.secondary6} />
                            <Text className="text-white text-lg">This account is private</Text>
                            <Text className="text-secondary6 text-center">
                                Follow this account to see their details once they approve.
                            </Text>
                        </View>
                    )}
                </ScrollView>
            )}
        </>
    );
}
