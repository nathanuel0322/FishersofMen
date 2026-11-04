import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { supabase } from "../../supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet, GlobalStyles } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import PostCard from "@/components/feed/PostCard";
import { POST_SELECT, Post, fetchLikedPostIds, setPostLiked } from "@/components/feed/posts";

const PAGE_SIZE = 50;
const FILTERS = ["New", "Top"] as const;
type Filter = (typeof FILTERS)[number];

export default function Feed() {
    const { user, churches } = useContext(AuthContext);
    const [posts, setPosts] = useState<Post[]>([]);
    const [likedIds, setLikedIds] = useState<Set<number>>(new Set());
    const [filter, setFilter] = useState<Filter>("New");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const churchId = user?.church_id;
    const userId = user?.id;
    const church = churches.find((c) => String(c.id) === String(churchId));

    const fetchPosts = useCallback(async () => {
        if (!churchId || !userId) return;
        // posts from the church the user is a part of (RLS also limits reads to members)
        const query = supabase.from("posts").select(POST_SELECT).eq("church_id", churchId);
        const { data, error } = await (filter === "Top"
            ? query.order("likes", { ascending: false }).order("created_at", { ascending: false })
            : query.order("created_at", { ascending: false })
        ).limit(PAGE_SIZE);
        if (error) {
            console.error("Error fetching posts:", error);
            toastError("Couldn't load posts.");
            return;
        }
        const fetched = data as unknown as Post[];
        setPosts(fetched);
        setLikedIds(await fetchLikedPostIds(fetched.map((p) => p.id), userId));
    }, [churchId, userId, filter]);

    useEffect(() => {
        if (!churchId) {
            setPosts([]);
            setLoading(false);
            return;
        }
        // refetch when this church's posts change (new posts, like counts); removed on unmount / change
        const channel = supabase
            .channel(`posts:${churchId}`)
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "posts", filter: `church_id=eq.${churchId}` },
                () => fetchPosts()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [churchId, fetchPosts]);

    // load on open and whenever the tab regains focus (e.g. back from a post with new comments)
    useFocusEffect(
        useCallback(() => {
            if (!churchId) return;
            fetchPosts().finally(() => setLoading(false));
        }, [churchId, fetchPosts])
    );

    // hide posts from people the user has blocked
    const visiblePosts = useMemo(
        () => posts.filter((post) => !user?.blocked?.includes(post.user_id)),
        [posts, user?.blocked]
    );

    const toggleLike = async (post: Post) => {
        if (!userId) return;
        const liked = likedIds.has(post.id);
        const apply = (nowLiked: boolean) => {
            setLikedIds((prev) => {
                const next = new Set(prev);
                if (nowLiked) next.add(post.id);
                else next.delete(post.id);
                return next;
            });
            setPosts((prev) =>
                prev.map((p) => (p.id === post.id ? { ...p, likes: Math.max(0, (p.likes ?? 0) + (nowLiked ? 1 : -1)) } : p))
            );
        };
        apply(!liked);
        const error = await setPostLiked(post.id, userId, !liked);
        if (error) {
            console.error("Error updating like:", error);
            apply(liked);
            toastError("Couldn't update like, please try again.");
        }
    };

    if (loading)
        return (
            <View style={GlobalStyles.container}>
                <ActivityIndicator size="large" />
            </View>
        );

    if (!churchId)
        return (
            <View style={GlobalStyles.container} className="gap-6 px-8">
                <Text className="text-center text-white text-2xl">
                    Join a church to see its feed and post with its members.
                </Text>
                <TouchableOpacity
                    className="rounded-2xl px-6 py-3"
                    style={{ backgroundColor: colorSet.primary4 }}
                    onPress={() => router.push("/(tabs)/maps")}
                >
                    <Text className="text-white text-lg font-semibold">Find a church</Text>
                </TouchableOpacity>
            </View>
        );

    return (
        <View className="flex-1 bg-primary1">
            <ScrollView
                className="w-full"
                contentContainerClassName="px-4 pb-32 gap-4"
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        tintColor="white"
                        onRefresh={async () => {
                            setRefreshing(true);
                            await fetchPosts();
                            setRefreshing(false);
                        }}
                    />
                }
            >
                <View className="flex-row justify-between items-center mt-6">
                    <Text className="text-white text-2xl font-semibold flex-1" numberOfLines={1}>
                        {church?.name ?? "Your church"}
                    </Text>
                    <TouchableOpacity
                        className="flex-row items-center gap-1 rounded-full px-4 py-2"
                        style={{ backgroundColor: colorSet.primary4 }}
                        onPress={() => router.push("/post/new")}
                    >
                        <Ionicons name="add" size={20} color="white" />
                        <Text className="text-white font-semibold">Post</Text>
                    </TouchableOpacity>
                </View>
                <View className="flex-row gap-2 mb-2">
                    {FILTERS.map((tab) => (
                        <TouchableOpacity
                            key={tab}
                            className="px-4 py-1 rounded-full"
                            onPress={() => setFilter(tab)}
                            style={{ backgroundColor: filter === tab ? colorSet.blue6 : colorSet.neutral11 }}
                        >
                            <Text style={{ color: filter === tab ? "white" : "#808080" }}>{tab}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
                {visiblePosts.length === 0 ? (
                    <Text className="text-secondary6 text-center text-base mt-10">
                        No posts yet. Be the first to share something!
                    </Text>
                ) : (
                    visiblePosts.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            liked={likedIds.has(post.id)}
                            onToggleLike={() => toggleLike(post)}
                            onPress={() => router.push({ pathname: "/post/[postId]", params: { postId: post.id } })}
                        />
                    ))
                )}
            </ScrollView>
        </View>
    );
}
