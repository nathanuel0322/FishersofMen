import { useCallback, useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatDistanceToNow } from "date-fns";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import Avatar from "@/components/Avatar";
import PostCard from "@/components/feed/PostCard";
import { authorFields, Comment, confirmBlock, fetchPosts, Post, report } from "@/components/feed/posts";

export default function PostDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const postId = Number(id);
    const { user } = useContext(AuthContext);
    const insets = useSafeAreaInsets();
    const [post, setPost] = useState<Post | null>(null);
    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(true);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const [posts, commentResult] = await Promise.all([
                fetchPosts(user.id, { postId }),
                supabase
                    .from("comments")
                    .select(`id, created_at, post_id, user_id, content, ${authorFields("comments")}`)
                    .eq("post_id", postId)
                    .order("created_at"),
            ]);
            if (commentResult.error) throw commentResult.error;
            setPost(posts[0] ?? null);
            setComments(commentResult.data as unknown as Comment[]);
        } catch (error) {
            console.warn(error);
            toastError("Couldn't load this post.");
        } finally {
            setLoading(false);
        }
    }, [user?.id, postId]);

    useEffect(() => {
        load();
        const channel = supabase
            .channel(`post-${postId}-comments`)
            .on("postgres_changes", { event: "*", schema: "public", table: "comments", filter: `post_id=eq.${postId}` }, load)
            .subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [load, postId]);

    const send = async () => {
        const content = draft.trim();
        if (!content) return;
        setSending(true);
        const { error } = await supabase.from("comments").insert({ post_id: postId, content });
        setSending(false);
        if (error) return toastError("Couldn't post your comment.");
        setDraft("");
        load();
    };

    const isChurchAdmin = !!post && !!user?.admin_church_ids.includes(post.church_id);

    const deleteComment = async (comment: Comment) => {
        const { error } = await supabase.from("comments").delete().eq("id", comment.id);
        if (error) toastError("Couldn't delete the comment.");
        else load();
    };

    const showCommentMenu = (comment: Comment) => {
        if (comment.user_id === user?.id)
            return Alert.alert("Your comment", undefined, [
                { text: "Delete Comment", style: "destructive", onPress: () => deleteComment(comment) },
                { text: "Cancel", style: "cancel" },
            ]);
        if (!comment.author) return;
        const author = comment.author;
        Alert.alert(`Comment by @${author.username}`, undefined, [
            ...(isChurchAdmin
                ? [{ text: "Remove Comment (Church Admin)", style: "destructive" as const, onPress: () => deleteComment(comment) }]
                : []),
            { text: "Report Comment", onPress: () => report({ comment_id: comment.id, reported_user_id: author.id }) },
            { text: `Block @${author.username}`, style: "destructive", onPress: () => confirmBlock(author, load) },
            { text: "Cancel", style: "cancel" },
        ]);
    };

    if (!user) return null;

    if (loading)
        return (
            <View className="flex-1 items-center justify-center bg-primary1">
                <ActivityIndicator size="large" color={colorSet.white} />
            </View>
        );

    if (!post)
        return (
            <View className="flex-1 items-center justify-center bg-primary1 px-8">
                <Text className="text-white text-lg text-center">This post is no longer available.</Text>
            </View>
        );

    return (
        <KeyboardAvoidingView
            className="flex-1 bg-primary1"
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={insets.top + 44}
        >
            <FlatList
                contentContainerClassName="px-4 pb-6 gap-4"
                data={comments}
                keyExtractor={(comment) => comment.id.toString()}
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={
                    <View className="gap-4 pt-2">
                        <PostCard
                            post={post}
                            currentUserId={user.id}
                            expanded
                            onChange={setPost}
                            onRemove={() => router.back()}
                            canModerate={isChurchAdmin}
                        />
                        <Text className="text-secondary6 font-semibold">
                            {comments.length === 0 ? "No comments yet" : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
                        </Text>
                    </View>
                }
                renderItem={({ item }) => (
                    <TouchableOpacity className="flex-row gap-3" onLongPress={() => showCommentMenu(item)} delayLongPress={300}>
                        <TouchableOpacity
                            disabled={!item.author}
                            onPress={() => item.author && router.push({ pathname: "/user/[id]", params: { id: item.author.id } })}
                        >
                            <Avatar uri={item.author?.imgurl} size={32} />
                        </TouchableOpacity>
                        <View className="flex-1 bg-neutral11 rounded-2xl px-3 py-2">
                            <View className="flex-row justify-between items-center">
                                <Text className="text-white font-semibold">
                                    {item.author?.name || item.author?.username || "Former member"}
                                </Text>
                                <TouchableOpacity onPress={() => showCommentMenu(item)} hitSlop={10} accessibilityLabel="Comment options">
                                    <Ionicons name="ellipsis-horizontal" size={16} color={colorSet.secondary6} />
                                </TouchableOpacity>
                            </View>
                            <Text className="text-neutral5 mt-0.5">{item.content}</Text>
                            <Text className="text-secondary6 text-xs mt-1">
                                {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                            </Text>
                        </View>
                    </TouchableOpacity>
                )}
            />
            <View
                className="flex-row items-end gap-2 px-4 pt-2 border-t border-neutral11 bg-primary1"
                style={{ paddingBottom: Math.max(insets.bottom, 8) }}
            >
                <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Write a comment…"
                    placeholderTextColor={colorSet.secondary6}
                    multiline
                    maxLength={1000}
                    className="flex-1 bg-neutral11 text-white rounded-2xl px-4 py-2.5 text-base max-h-32"
                />
                <TouchableOpacity
                    onPress={send}
                    disabled={!draft.trim() || sending}
                    accessibilityLabel="Send comment"
                    className="h-11 w-11 items-center justify-center rounded-full"
                    style={{ backgroundColor: draft.trim() ? colorSet.primary4 : colorSet.neutral11 }}
                >
                    {sending ? <ActivityIndicator color={colorSet.white} /> : <Ionicons name="arrow-up" size={22} color={colorSet.white} />}
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}
