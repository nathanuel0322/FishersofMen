import { useCallback, useContext, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { confirmAction, errorMessage, toastError, toastSuccess } from "@/components/GlobalFunctions";
import { displayName, fetchProfile } from "@/components/data/profiles";
import { block, getFollowCounts, getFollowStatus, isBlocked, removeFollower, unblock } from "@/components/data/social";
import { fetchUserPosts } from "@/components/data/posts";
import { FeedPost, FollowStatus, Profile } from "@/components/types";
import ScreenHeader, { HeaderIconButton } from "@/components/ui/ScreenHeader";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ActionSheet, { SheetAction } from "@/components/ui/ActionSheet";
import ReportSheet from "@/components/ui/ReportSheet";
import FollowButton from "@/components/people/FollowButton";
import ChurchRow from "@/components/church/ChurchRow";
import PostCard from "@/components/feed/PostCard";

export default function UserProfile() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user, churches } = useContext(AuthContext);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [counts, setCounts] = useState({ followers: 0, following: 0 });
    const [status, setStatus] = useState<FollowStatus>("none");
    const [followsMe, setFollowsMe] = useState(false);
    const [blocked, setBlocked] = useState(false);
    const [posts, setPosts] = useState<FeedPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const [reporting, setReporting] = useState(false);

    const load = useCallback(async () => {
        if (!user || !id || id === user.id) return;
        try {
            const [p, c, s, back, b] = await Promise.all([
                fetchProfile(id),
                getFollowCounts(id),
                getFollowStatus(user.id, id),
                getFollowStatus(id, user.id),
                isBlocked(user.id, id),
            ]);
            setProfile(p);
            setCounts(c);
            setStatus(s);
            setFollowsMe(back === "accepted");
            setBlocked(b);
            const visible = p && !b && (!p.private || s === "accepted");
            setPosts(visible ? await fetchUserPosts(id) : []);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [id, user?.id]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    if (user && id === user.id) return <Redirect href="/(tabs)/profile" />;

    if (loading)
        return (
            <View className="flex-1 bg-primary1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );

    if (!profile)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Profile" />
                <EmptyState icon="person-outline" title="This account doesn't exist" />
            </View>
        );

    const name = displayName(profile);
    const church = churches.find((c) => String(c.id) === String(profile.church_id));
    const canSeeDetails = !blocked && (!profile.private || status === "accepted");

    const doUnblock = async () => {
        if (!user) return;
        try {
            await unblock(user.id, profile.id);
            toastSuccess(`Unblocked ${name}`);
            load();
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    const actions: SheetAction[] = [];
    if (followsMe)
        actions.push({
            label: "Remove follower",
            icon: "person-remove-outline",
            onPress: async () => {
                if (!user || !(await confirmAction(`Remove ${name} as a follower?`, "", { confirmText: "Remove" })))
                    return;
                try {
                    await removeFollower(user.id, profile.id);
                    load();
                } catch (e) {
                    toastError(errorMessage(e));
                }
            },
        });
    actions.push(
        { label: `Report ${name}`, icon: "flag-outline", onPress: () => setReporting(true) },
        blocked
            ? {
                  label: `Unblock ${name}`,
                  icon: "lock-open-outline",
                  onPress: doUnblock,
              }
            : {
                  label: `Block ${name}`,
                  icon: "ban-outline",
                  destructive: true,
                  onPress: async () => {
                      if (!user) return;
                      const ok = await confirmAction(
                          `Block ${name}?`,
                          "They won't be able to follow you, and you won't see their posts, comments or messages.",
                          { confirmText: "Block", destructive: true }
                      );
                      if (!ok) return;
                      try {
                          await block(user.id, profile.id);
                          toastSuccess(`Blocked ${name}`);
                          load();
                      } catch (e) {
                          toastError(errorMessage(e));
                      }
                  },
              }
    );

    const stat = (label: string, value: number, tab: "followers" | "following") => (
        <TouchableOpacity
            className="items-center"
            disabled={!canSeeDetails}
            onPress={() => router.push({ pathname: "/user/[id]/connections", params: { id: profile.id, tab } })}
        >
            <Text className="text-white text-xl font-semibold">{value}</Text>
            <Text className="text-secondary6 text-sm">{label}</Text>
        </TouchableOpacity>
    );

    return (
        <View className="flex-1 bg-primary1">
            <ScreenHeader
                title={profile.username ? `@${profile.username}` : name}
                right={
                    <HeaderIconButton
                        icon="ellipsis-horizontal"
                        label="More options"
                        onPress={() => setMenuOpen(true)}
                    />
                }
            />
            <ScrollView
                contentContainerStyle={{ paddingBottom: 48, maxWidth: 720, width: "100%", alignSelf: "center" }}
            >
                <View style={{ height: 140, backgroundColor: colorSet.neutral11 }}>
                    {profile.coverurl && !blocked && (
                        <Image source={{ uri: profile.coverurl }} style={{ width: "100%", height: "100%" }} />
                    )}
                </View>
                <View className="items-center" style={{ marginTop: -56 }}>
                    <Avatar
                        uri={blocked ? null : profile.imgurl}
                        size={112}
                        radius={24}
                        style={{ borderWidth: 4, borderColor: colorSet.primary1 }}
                    />
                    <View className="flex-row items-center gap-1.5 mt-3">
                        <Text className="text-white text-2xl font-bold">{name}</Text>
                        {profile.private && <Ionicons name="lock-closed" size={16} color={colorSet.secondary6} />}
                    </View>
                    {profile.username && <Text className="text-secondary6 text-base">@{profile.username}</Text>}
                    {followsMe && !blocked && (
                        <View className="mt-2 rounded-full px-3 py-1 bg-neutral11">
                            <Text className="text-secondary6 text-xs">
                                {status === "accepted" ? "You're friends" : "Follows you"}
                            </Text>
                        </View>
                    )}
                    {!!profile.bio && canSeeDetails && (
                        <Text className="text-white text-base text-center mt-3 px-8">{profile.bio}</Text>
                    )}
                    <View className="flex-row gap-12 mt-5">
                        {stat("Followers", counts.followers, "followers")}
                        {stat("Following", counts.following, "following")}
                    </View>
                    <View className="mt-5">
                        {blocked ? (
                            <Button small title="Unblock" variant="secondary" onPress={doUnblock} />
                        ) : (
                            <FollowButton
                                small={false}
                                targetId={profile.id}
                                status={status}
                                followsMe={followsMe}
                                onChange={() => load()}
                            />
                        )}
                    </View>
                </View>

                {canSeeDetails && church && (
                    <View className="px-4 mt-6">
                        <Text className="text-white text-lg font-semibold mb-3">Home church</Text>
                        <ChurchRow church={church} />
                    </View>
                )}

                <View className="px-4 mt-4">
                    {blocked ? (
                        <EmptyState icon="ban-outline" title={`You blocked ${name}`} />
                    ) : !canSeeDetails ? (
                        <EmptyState
                            icon="lock-closed-outline"
                            title="This account is private"
                            subtitle={
                                status === "pending"
                                    ? "Your follow request is waiting for approval."
                                    : `Follow ${name} to see their posts and church.`
                            }
                        />
                    ) : (
                        <>
                            <Text className="text-white text-lg font-semibold mb-3">Posts</Text>
                            {posts.length === 0 ? (
                                <Text className="text-secondary6">No posts yet.</Text>
                            ) : (
                                posts.map((post) => (
                                    <PostCard
                                        key={post.id}
                                        post={post}
                                        onChanged={load}
                                        onDeleted={() => setPosts((prev) => prev.filter((p) => p.id !== post.id))}
                                    />
                                ))
                            )}
                        </>
                    )}
                </View>
            </ScrollView>
            <ActionSheet visible={menuOpen} title={name} actions={actions} onClose={() => setMenuOpen(false)} />
            <ReportSheet
                visible={reporting}
                onClose={() => setReporting(false)}
                targetType="user"
                targetId={profile.id}
            />
        </View>
    );
}
