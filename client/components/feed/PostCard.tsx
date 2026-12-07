import { Alert, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatDistanceToNow } from "date-fns";
import Avatar from "../Avatar";
import { colorSet } from "../GlobalStyles";
import { toastError, toastSuccess } from "../GlobalFunctions";
import { supabase } from "@/supabase";
import { confirmBlock, Post, report, setLiked, setPinned } from "./posts";

export default function PostCard({
    post,
    currentUserId,
    onChange,
    onRemove,
    canModerate = false,
    expanded = false,
}: {
    post: Post;
    currentUserId: string;
    /** Called with the updated post after an optimistic like change. */
    onChange: (post: Post) => void;
    /** Called when posts should leave the list: this one (deleted) or all of its author's (author blocked). */
    onRemove: (scope: "post" | "author") => void;
    /** True for admins of the post's church, who can remove anyone's post. */
    canModerate?: boolean;
    expanded?: boolean;
}) {
    const isOwn = post.user_id === currentUserId;
    const authorName = post.author?.name || post.author?.username || "Former member";

    const toggleLike = async () => {
        const liked = !post.liked;
        onChange({ ...post, liked, like_count: post.like_count + (liked ? 1 : -1) });
        try {
            await setLiked(post.id, liked);
        } catch {
            onChange(post);
            toastError("Couldn't update your like.");
        }
    };

    const deletePost = async () => {
        const { error } = await supabase.from("posts").delete().eq("id", post.id);
        if (error) toastError("Couldn't delete the post.");
        else onRemove("post");
    };

    const togglePin = async () => {
        const pinned = !post.pinned;
        try {
            await setPinned(post.id, pinned);
            onChange({ ...post, pinned });
            toastSuccess(pinned ? "Pinned to the top of the feed." : "Unpinned.");
        } catch {
            toastError("Couldn't update the pin.");
        }
    };

    const pinAction = canModerate ? [{ text: post.pinned ? "Unpin" : "Pin to top", onPress: togglePin }] : [];

    const showMenu = () => {
        if (isOwn)
            return Alert.alert("Your post", undefined, [
                ...pinAction,
                { text: "Delete Post", style: "destructive", onPress: deletePost },
                { text: "Cancel", style: "cancel" },
            ]);
        if (!post.author) {
            if (canModerate)
                Alert.alert("Post", undefined, [
                    ...pinAction,
                    { text: "Remove Post", style: "destructive", onPress: deletePost },
                    { text: "Cancel", style: "cancel" },
                ]);
            return;
        }
        const author = post.author;
        Alert.alert(`Post by @${author.username}`, undefined, [
            ...pinAction,
            ...(canModerate
                ? [{ text: "Remove Post (Church Admin)", style: "destructive" as const, onPress: deletePost }]
                : []),
            { text: "Report Post", onPress: () => report({ post_id: post.id, reported_user_id: author.id }) },
            {
                text: `Block @${author.username}`,
                style: "destructive",
                onPress: () => confirmBlock(author, () => onRemove("author")),
            },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    const openPost = () => router.push({ pathname: "/post/[id]", params: { id: post.id } });

    return (
        <TouchableOpacity
            activeOpacity={expanded ? 1 : 0.8}
            disabled={expanded}
            onPress={openPost}
            className="rounded-2xl bg-neutral11 p-4 gap-3"
        >
            {post.pinned && (
                <View className="flex-row items-center gap-1">
                    <Ionicons name="pin" size={14} color={colorSet.secondary6} />
                    <Text className="text-secondary6 text-xs font-semibold">Pinned</Text>
                </View>
            )}
            <View className="flex-row items-center gap-3">
                <TouchableOpacity
                    className="flex-row items-center gap-3 flex-1"
                    disabled={!post.author}
                    onPress={() => post.author && router.push({ pathname: "/user/[id]", params: { id: post.author.id } })}
                >
                    <Avatar uri={post.author?.imgurl} size={40} />
                    <View className="flex-1">
                        <Text numberOfLines={1} className="text-white font-semibold text-base">
                            {authorName}
                        </Text>
                        <Text className="text-secondary6 text-xs">
                            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                        </Text>
                    </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={showMenu} hitSlop={12} accessibilityLabel="Post options">
                    <Ionicons name="ellipsis-horizontal" size={20} color={colorSet.secondary6} />
                </TouchableOpacity>
            </View>
            <Text className="text-white font-bold text-lg">{post.title}</Text>
            {!!post.body && (
                <Text className="text-neutral5 text-base leading-6" numberOfLines={expanded ? undefined : 6}>
                    {post.body}
                </Text>
            )}
            <View className="flex-row gap-6 mt-1">
                <TouchableOpacity
                    className="flex-row items-center gap-1.5"
                    onPress={toggleLike}
                    hitSlop={8}
                    accessibilityLabel={post.liked ? "Unlike" : "Like"}
                >
                    <Ionicons
                        name={post.liked ? "heart" : "heart-outline"}
                        size={22}
                        color={post.liked ? colorSet.accent1 : colorSet.secondary6}
                    />
                    <Text className="text-secondary6">{post.like_count}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    className="flex-row items-center gap-1.5"
                    onPress={openPost}
                    disabled={expanded}
                    hitSlop={8}
                    accessibilityLabel="Comments"
                >
                    <Ionicons name="chatbubble-outline" size={20} color={colorSet.secondary6} />
                    <Text className="text-secondary6">{post.comment_count}</Text>
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
    );
}
