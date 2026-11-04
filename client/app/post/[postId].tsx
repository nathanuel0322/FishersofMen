import React, { useCallback, useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDistanceToNow } from "date-fns";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PostCard from "@/components/feed/PostCard";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import { Comment, POST_SELECT, Post, displayName, fetchLikedPostIds, setPostLiked } from "@/components/feed/posts";
import { supabase } from "@/supabase";
import { useReport } from "@/components/ReportModal";

const COMMENT_MAX = 2000;

export default function PostScreen() {
    const { postId: postIdParam } = useLocalSearchParams<{ postId: string }>();
    const postId = Number(postIdParam);
    const { user } = useContext(AuthContext);
    const [post, setPost] = useState<Post | null>(null);
    const [comments, setComments] = useState<Comment[]>([]);
    const [liked, setLiked] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [loading, setLoading] = useState(true);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const { openReport, reportModal } = useReport();

    const load = useCallback(async () => {
        if (!user) return;
        const [{ data: postData, error: postError }, { data: commentData, error: commentError }] = await Promise.all([
            supabase.from("posts").select(POST_SELECT).eq("id", postId).maybeSingle(),
            supabase
                .from("comments")
                .select("*, users(id, username, name, imgurl)")
                .eq("post_id", postId)
                .order("created_at", { ascending: true }),
        ]);
        if (postError || commentError) console.error("Error loading post:", postError ?? commentError);
        const loaded = postData as unknown as Post | null;
        setPost(loaded);
        setComments(((commentData ?? []) as unknown as Comment[]).filter((c) => !user.blocked?.includes(c.user_id)));
        if (loaded) {
            setLiked((await fetchLikedPostIds([loaded.id], user.id)).has(loaded.id));
            const { data: admin } = await supabase
                .from("church_admins")
                .select("user_id")
                .eq("church_id", loaded.church_id)
                .eq("user_id", user.id)
                .maybeSingle();
            setIsAdmin(!!admin);
        }
    }, [postId, user]);

    useEffect(() => {
        load().finally(() => setLoading(false));
    }, [load]);

    const toggleLike = async () => {
        if (!user || !post) return;
        const wasLiked = liked;
        const bump = (delta: number) => setPost((p) => (p ? { ...p, likes: Math.max(0, (p.likes ?? 0) + delta) } : p));
        setLiked(!wasLiked);
        bump(wasLiked ? -1 : 1);
        const error = await setPostLiked(post.id, user.id, !wasLiked);
        if (error) {
            setLiked(wasLiked);
            bump(wasLiked ? 1 : -1);
            toastError("Couldn't update like, please try again.");
        }
    };

    const sendComment = async () => {
        const content = draft.trim();
        if (!user || !post || !content || sending) return;
        setSending(true);
        const { data, error } = await supabase
            .from("comments")
            .insert({ post_id: post.id, user_id: user.id, content })
            .select("*, users(id, username, name, imgurl)")
            .single();
        setSending(false);
        if (error) {
            console.error("Error adding comment:", error);
            toastError("Couldn't add your comment, please try again.");
            return;
        }
        setDraft("");
        setComments((prev) => [...prev, data as unknown as Comment]);
        setPost((p) => (p ? { ...p, comments: [{ count: (p.comments?.[0]?.count ?? 0) + 1 }] } : p));
    };

    const onCommentLongPress = (comment: Comment) => {
        const mine = comment.user_id === user?.id;
        const canDelete = mine || isAdmin;
        Alert.alert("Comment", undefined, [
            ...(canDelete
                ? [{ text: "Delete", style: "destructive" as const, onPress: () => confirmDeleteComment(comment) }]
                : []),
            ...(!mine
                ? [{ text: "Report", onPress: () => openReport({ type: "comment", id: comment.id, label: "comment" }) }]
                : []),
            { text: "Cancel", style: "cancel" as const },
        ]);
    };

    const confirmDeleteComment = (comment: Comment) =>
        Alert.alert("Delete comment?", undefined, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    const { error } = await supabase.from("comments").delete().eq("id", comment.id);
                    if (error) {
                        toastError("Couldn't delete the comment.");
                        return;
                    }
                    setComments((prev) => prev.filter((c) => c.id !== comment.id));
                    setPost((p) => (p ? { ...p, comments: [{ count: Math.max(0, (p.comments?.[0]?.count ?? 1) - 1) }] } : p));
                },
            },
        ]);

    const confirmDeletePost = () =>
        Alert.alert("Delete post?", "This also removes its comments and likes.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    if (!post) return;
                    const { error } = await supabase.from("posts").delete().eq("id", post.id);
                    if (error) {
                        toastError("Couldn't delete the post.");
                        return;
                    }
                    router.back();
                },
            },
        ]);

    const canDeletePost = !!post && (post.user_id === user?.id || isAdmin);

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader
                currentPage="Post"
                right={
                    canDeletePost
                        ? {
                              icon: <Ionicons name="trash-outline" size={22} color={colorSet.red8} />,
                              onPress: confirmDeletePost,
                              accessibilityLabel: "Delete post",
                          }
                        : post
                          ? {
                                icon: <Ionicons name="flag-outline" size={22} color="white" />,
                                onPress: () => openReport({ type: "post", id: post.id, label: "post" }),
                                accessibilityLabel: "Report post",
                            }
                          : undefined
                }
            />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : !post ? (
                <Text className="text-white text-xl text-center mt-[30vh] px-8">
                    This post isn't available. It may have been deleted.
                </Text>
            ) : (
                <>
                    <ScrollView contentContainerClassName="px-4 pt-4 pb-8 gap-4" keyboardShouldPersistTaps="handled">
                        <PostCard post={post} liked={liked} onToggleLike={toggleLike} expanded />
                        <Text className="text-white text-lg mt-2">Comments</Text>
                        {comments.length === 0 && <Text className="text-secondary6">No comments yet.</Text>}
                        {comments.map((comment) => {
                            return (
                                <Pressable
                                    key={comment.id}
                                    className="flex-row gap-3"
                                    onLongPress={() => onCommentLongPress(comment)}
                                >
                                    <TouchableOpacity
                                        onPress={() =>
                                            router.push({ pathname: "/user/[userId]", params: { userId: comment.user_id } })
                                        }
                                    >
                                        <Avatar uri={comment.users?.imgurl} size={36} radius={18} />
                                    </TouchableOpacity>
                                    <View className="flex-1 rounded-xl px-3 py-2" style={{ backgroundColor: colorSet.neutral11 }}>
                                        <View className="flex-row justify-between gap-2">
                                            <Text className="text-white font-semibold flex-shrink" numberOfLines={1}>
                                                {displayName(comment.users)}
                                            </Text>
                                            <Text className="text-xs" style={{ color: "#808080" }}>
                                                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                                            </Text>
                                        </View>
                                        <Text className="text-secondary6 mt-1">{comment.content}</Text>
                                    </View>
                                </Pressable>
                            );
                        })}
                        {comments.length > 0 && (
                            <Text className="text-xs text-center" style={{ color: "#808080" }}>
                                Long-press a comment to delete or report it
                            </Text>
                        )}
                    </ScrollView>
                    <View
                        className="flex-row items-end gap-2 px-4 pt-2 pb-8"
                        style={{ backgroundColor: colorSet.neutral12 }}
                    >
                        <TextInput
                            className="flex-1 rounded-2xl px-4 py-3 text-white text-base"
                            style={{ backgroundColor: colorSet.neutral11, maxHeight: 120 }}
                            placeholder="Add a comment"
                            placeholderTextColor="#808080"
                            value={draft}
                            onChangeText={setDraft}
                            maxLength={COMMENT_MAX}
                            multiline
                        />
                        <TouchableOpacity
                            className="rounded-full p-3"
                            style={{ backgroundColor: draft.trim() ? colorSet.primary4 : colorSet.neutral11 }}
                            onPress={sendComment}
                            disabled={!draft.trim() || sending}
                            accessibilityLabel="Send comment"
                        >
                            {sending ? <ActivityIndicator color="white" /> : <Ionicons name="send" size={20} color="white" />}
                        </TouchableOpacity>
                    </View>
                </>
            )}
            {reportModal}
        </KeyboardAvoidingView>
    );
}
