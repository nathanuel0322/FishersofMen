import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, RefreshControl, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet, TAB_BAR_CLEARANCE } from "@/components/GlobalStyles";
import { churchPhotoUrl, errorMessage, toastError } from "@/components/GlobalFunctions";
import { FEED_PAGE_SIZE, FeedSort, fetchFeed } from "@/components/data/posts";
import { FeedPost } from "@/components/types";
import PostCard from "@/components/feed/PostCard";
import Segmented from "@/components/ui/Segmented";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { HeaderIconButton } from "@/components/ui/ScreenHeader";

export default function Feed() {
    const { user, membership, churches, refreshMembership } = useContext(AuthContext);
    const [posts, setPosts] = useState<FeedPost[]>([]);
    const [filter, setFilter] = useState<FeedSort>("New");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const page = useRef(0);
    const loadingMore = useRef(false);

    const churchId = membership?.status === "active" ? membership.church_id : null;
    const church = churches.find((c) => c.id === membership?.church_id);

    // Pick up approvals that happened while the user was elsewhere.
    useFocusEffect(
        useCallback(() => {
            refreshMembership();
        }, [refreshMembership])
    );

    const loadFirstPage = useCallback(async () => {
        if (!churchId) {
            setLoading(false);
            return;
        }
        try {
            const rows = await fetchFeed(churchId, filter, 0);
            page.current = 0;
            setPosts(rows);
            setHasMore(rows.length === FEED_PAGE_SIZE);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [churchId, filter]);

    useEffect(() => {
        setLoading(true);
        loadFirstPage();
    }, [loadFirstPage]);

    // Live updates when anyone posts, edits or deletes in this church.
    useEffect(() => {
        if (!churchId) return;
        const channel = supabase
            .channel(`church-feed-${churchId}`)
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "posts", filter: `church_id=eq.${churchId}` },
                () => loadFirstPage()
            )
            .subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [churchId, loadFirstPage]);

    const loadMore = async () => {
        if (!churchId || !hasMore || loadingMore.current) return;
        loadingMore.current = true;
        try {
            const rows = await fetchFeed(churchId, filter, page.current + 1);
            page.current += 1;
            setPosts((prev) => [...prev, ...rows.filter((r) => !prev.some((p) => p.id === r.id))]);
            setHasMore(rows.length === FEED_PAGE_SIZE);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            loadingMore.current = false;
        }
    };

    if (loading || !user)
        return (
            <View className="flex-1 bg-primary1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );

    if (!churchId)
        return (
            <View className="flex-1 bg-primary1 justify-center">
                {membership?.status === "pending" ? (
                    <EmptyState
                        icon="time-outline"
                        title="Request pending"
                        subtitle={`${church?.name ?? "The church"} admins will review your request to join. Their feed will show up here.`}
                        action={
                            church && (
                                <Button
                                    title="View church"
                                    variant="secondary"
                                    onPress={() => router.push(`/church/${church.id}`)}
                                />
                            )
                        }
                    />
                ) : (
                    <EmptyState
                        icon="business-outline"
                        title="Find your church"
                        subtitle="Join a church to see its posts, announcements and events, and to chat with its members."
                        action={
                            <Button title="Browse churches" icon="map" onPress={() => router.push("/(tabs)/maps")} />
                        }
                    />
                )}
            </View>
        );

    return (
        <View className="flex-1 bg-primary1">
            <View className="px-4 pt-4 pb-3 gap-3" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
                <View className="flex-row items-center gap-3">
                    <TouchableOpacity
                        className="flex-1 flex-row items-center gap-3"
                        onPress={() => router.push(`/church/${churchId}`)}
                    >
                        {church && (
                            <Image
                                source={{ uri: churchPhotoUrl(church, 200) }}
                                style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colorSet.neutral11 }}
                            />
                        )}
                        <View className="flex-1">
                            <Text className="text-secondary6 text-xs">Your church</Text>
                            <Text className="text-white text-lg font-bold" numberOfLines={1}>
                                {church?.name ?? "Feed"}
                            </Text>
                        </View>
                    </TouchableOpacity>
                    <HeaderIconButton
                        icon="chatbubbles-outline"
                        label="Church chat"
                        onPress={() => router.push(`/church/${churchId}/chat`)}
                    />
                    <HeaderIconButton icon="create-outline" label="New post" onPress={() => router.push("/compose")} />
                </View>
                <Segmented options={["New", "Top"] as const} value={filter} onChange={setFilter} />
            </View>
            <FlatList
                data={posts}
                keyExtractor={(p) => p.id.toString()}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingBottom: TAB_BAR_CLEARANCE,
                    maxWidth: 720,
                    width: "100%",
                    alignSelf: "center",
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        tintColor="white"
                        onRefresh={() => {
                            setRefreshing(true);
                            loadFirstPage();
                        }}
                    />
                }
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                renderItem={({ item }) => (
                    <PostCard
                        post={item}
                        onChanged={loadFirstPage}
                        onDeleted={() => setPosts((prev) => prev.filter((p) => p.id !== item.id))}
                    />
                )}
                ListEmptyComponent={
                    <EmptyState
                        icon="newspaper-outline"
                        title={filter === "Top" ? "Nothing popular yet" : "No posts yet"}
                        subtitle="Be the first to share something with your church."
                        action={<Button title="Write a post" icon="create" onPress={() => router.push("/compose")} />}
                    />
                }
            />
        </View>
    );
}
