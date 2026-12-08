import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import FormButton from "@/components/FormButton";
import PostCard from "@/components/feed/PostCard";
import { fetchPosts, Post } from "@/components/feed/posts";

type Sort = "New" | "Top";

export default function Feed() {
    const { user } = useContext(AuthContext);
    const navigation = useNavigation();
    const churchId = user?.church_id ?? null;
    const [posts, setPosts] = useState<Post[]>([]);
    const [sort, setSort] = useState<Sort>("New");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        if (!user || !churchId) return;
        try {
            setPosts(await fetchPosts(user.id, { churchId }));
        } catch (error) {
            console.warn(error);
            toastError("Couldn't load the feed. Pull down to try again.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user?.id, churchId]);

    // Reload on focus so new posts and comments made elsewhere show up.
    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    useEffect(() => {
        if (!churchId) return;
        supabase
            .from("churches")
            .select("name")
            .eq("id", churchId)
            .single()
            .then(({ data }) => data && navigation.setOptions({ title: data.name }));
        const channel = supabase
            .channel(`church-${churchId}-posts`)
            .on("postgres_changes", { event: "*", schema: "public", table: "posts", filter: `church_id=eq.${churchId}` }, load)
            .subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [churchId, load]);

    useEffect(() => {
        navigation.setOptions({
            headerRight: churchId
                ? () => (
                      <TouchableOpacity
                          onPress={() => router.push("/new-post")}
                          accessibilityLabel="New post"
                          hitSlop={12}
                          style={{ marginRight: 16 }}
                      >
                          <Ionicons name="create-outline" size={26} color={colorSet.white} />
                      </TouchableOpacity>
                  )
                : undefined,
            ...(churchId ? {} : { title: "Feed" }),
        });
    }, [churchId]);

    // Pinned posts stay on top in both sorts, so a pin change re-sorts locally without a refetch.
    const sorted = useMemo(
        () =>
            [...posts].sort(
                (a, b) =>
                    Number(b.pinned) - Number(a.pinned) ||
                    (sort === "Top" ? b.like_count - a.like_count : 0) ||
                    b.created_at.localeCompare(a.created_at)
            ),
        [posts, sort]
    );

    if (!user) return null;

    if (!churchId)
        return (
            <View className="flex-1 items-center justify-center px-8 gap-4 bg-primary1">
                <Ionicons name="people-outline" size={56} color={colorSet.secondary6} />
                <Text className="text-white text-xl text-center font-semibold">Join a church to see its feed</Text>
                <Text className="text-secondary6 text-base text-center">
                    Find your church on the map, open it, and tap "Make This My Church".
                </Text>
                <FormButton buttonTitle="Find a Church" onPress={() => router.navigate("/maps")} />
            </View>
        );

    if (loading)
        return (
            <View className="flex-1 items-center justify-center bg-primary1">
                <ActivityIndicator size="large" color={colorSet.white} />
            </View>
        );

    return (
        <FlatList
            className="bg-primary1"
            contentContainerClassName="px-4 pb-8 gap-4"
            data={sorted}
            keyExtractor={(post) => post.id.toString()}
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    tintColor={colorSet.white}
                    onRefresh={() => {
                        setRefreshing(true);
                        load();
                    }}
                />
            }
            ListHeaderComponent={
                <View className="flex-row gap-2 pt-2">
                    {(["New", "Top"] as Sort[]).map((option) => (
                        <TouchableOpacity
                            key={option}
                            onPress={() => setSort(option)}
                            className="px-4 py-1.5 rounded-full"
                            style={{ backgroundColor: sort === option ? colorSet.primary4 : colorSet.neutral11 }}
                            accessibilityState={{ selected: sort === option }}
                        >
                            <Text className="text-white font-medium">{option}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            }
            ListEmptyComponent={
                <View className="items-center mt-24 gap-3 px-6">
                    <Text className="text-white text-lg text-center">No posts yet.</Text>
                    <Text className="text-secondary6 text-center">Share a prayer request, a testimony, or an encouragement.</Text>
                    <FormButton buttonTitle="Write the First Post" onPress={() => router.push("/new-post")} />
                </View>
            }
            renderItem={({ item }) => (
                <PostCard
                    post={item}
                    currentUserId={user.id}
                    onChange={(updated) => setPosts((current) => current.map((p) => (p.id === updated.id ? updated : p)))}
                    onRemove={(scope) =>
                        setPosts((current) =>
                            current.filter((p) => (scope === "author" ? p.user_id !== item.user_id : p.id !== item.id))
                        )
                    }
                    canModerate={user.admin_church_ids.includes(churchId)}
                />
            )}
        />
    );
}
