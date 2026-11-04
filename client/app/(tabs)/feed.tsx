import { useContext, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { ActivityIndicator, Image, Text, TouchableOpacity, View } from "react-native";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { formatDistanceToNow } from "date-fns";
import Foundation from "@expo/vector-icons/Foundation";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { GlobalStyles } from "@/components/GlobalStyles";

export interface Post {
    id: number;
    created_at: string;
    user_id: string;
    church_id: string;
    title: string;
    body: string;
    // not selected by the feed query yet, so this may be missing
    comments?: { id: number; post_id: string; user_id: string; content: string; created_at: string }[];
    likes: number;
    // joined from the users table by the select below
    users: { imgurl: string | null; username: string | null } | null;
}

export default function Feed() {
    const { user } = useContext(AuthContext);
    const [posts, setPosts] = useState<Post[]>([]);
    const [filter, setFilter] = useState("New");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPosts = async () => {
            // get posts from the church the user is a part of
            const { data, error } = await supabase
                .from("posts")
                .select("*, users(imgurl,username)")
                .eq("church_id", user?.church_id)
                .order("created_at", { ascending: false })
                .limit(10);
            if (error) {
                console.error("Error fetching posts:", error);
                setLoading(false);
                return;
            }
            console.log("posts data:", data);
            const checked_posts_data = data as unknown as Post[];
            setPosts(checked_posts_data);
            setLoading(false);
        };

        fetchPosts();

        supabase
            .channel("room1")
            .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, async (payload) => {
                console.log("Change received!", payload);
                await fetchPosts();
            })
            .subscribe();
    }, []);

    if (loading)
        return (
            <View style={GlobalStyles.container}>
                <ActivityIndicator size="large" />
            </View>
        );

    if (!user?.church_id)
        return (
            <View style={GlobalStyles.container}>
                <Text className="text-center px-6 text-white text-2xl">
                    You are not part of a church. Please join a church to see the feed.
                </Text>
            </View>
        );

    return (
        <View className="w-full">
            <View className="!flex-row justify-between !items-center gap-[1vw] my-[8vh]">
                {["New", "Top"].map((tab, index) => (
                    <TouchableOpacity
                        key={index}
                        className="px-3 rounded-full"
                        onPress={() => setFilter(tab)}
                        style={{
                            backgroundColor: filter === tab ? "#1682FD" : "#EAEAEA",
                        }}
                    >
                        <Text style={{ color: filter === tab ? "white" : "#808080" }}>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            <View className="gap-[5vh]">
                {posts
                    // if filter is New, sort by date in descending order (supabase returns "created_at" as timestamptz)
                    // if filter is Top, sort by likes in descending order
                    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .map((post, index) => (
                        <View
                            key={index}
                            className="flex flex-col gap-[1.5vh] customshadow p-6 !items-start rounded-md w-full"
                        >
                            <View className="!flex-row justify-between w-full">
                                <View className="gap-[1vw] !flex-row items-center forumicontext">
                                    <Image
                                        source={
                                            post.users?.imgurl
                                                ? { uri: post.users.imgurl }
                                                : require("../../assets/images/blankpfp.png")
                                        }
                                        className="h-[8vh] w-[8vh] rounded-full"
                                        accessibilityLabel="Profile picture"
                                    />
                                    <View className="flex flex-col !items-start">
                                        {post.users?.username && <Text>{post.users.username}</Text>}
                                        <Text className="text-xs" style={{ color: "#808080" }}>
                                            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                                        </Text>
                                    </View>
                                </View>
                                {/* <TouchableOpacity>
                                    <BsThreeDotsVertical size={20} color={GlobalStyles.subtitle} />
                                </TouchableOpacity> */}
                            </View>
                            <Text className="font-bold text-left">{post.title}</Text>
                            <Text className="text-left">{post.body}</Text>
                            <View className="!flex-row justify-between w-full carddiv !items-start">
                                <View className="!flex-row gap-[1vw] forumicons">
                                    <View className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <Foundation name="comment" size={30} color="#808080" />
                                        <Text>{post.comments?.length ?? 0}</Text>
                                    </View>
                                    <View className="!flex-row text-[#808080] justify-center gap-[0.25vw]">
                                        <FontAwesome name="thumbs-up" size={30} color="#808080" />
                                        <Text>{post.likes}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    ))}
            </View>
        </View>
    );
}
