import { useCallback, useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { confirmAction, errorMessage, toastError } from "@/components/GlobalFunctions";
import { addComment, deleteComment, fetchComments, fetchPost } from "@/components/data/posts";
import { displayName } from "@/components/data/profiles";
import { listBlockedIds } from "@/components/data/social";
import { FeedPost, PostComment } from "@/components/types";
import PostCard from "@/components/feed/PostCard";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";
import ActionSheet, { SheetAction } from "@/components/ui/ActionSheet";
import ReportSheet from "@/components/ui/ReportSheet";

export default function PostDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const postId = Number(id);
    const { user, membership } = useContext(AuthContext);
    const [post, setPost] = useState<FeedPost | null>(null);
    const [comments, setComments] = useState<PostComment[]>([]);
    const [blocked, setBlocked] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [selected, setSelected] = useState<PostComment | null>(null);
    const [reporting, setReporting] = useState<PostComment | null>(null);

    const load = useCallback(async () => {
        try {
            const [p, c] = await Promise.all([fetchPost(postId), fetchComments(postId)]);
            setPost(p);
            setComments(c);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [postId]);

    useEffect(() => {
        load();
        if (user)
            listBlockedIds(user.id)
                .then(setBlocked)
                .catch(() => {});
        const channel = supabase
            .channel(`post-comments-${postId}`)
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "post_comments", filter: `post_id=eq.${postId}` },
                load
            )
            .subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [load]);

    const canComment =
        !!post && membership?.status === "active" && String(membership.church_id) === String(post.church_id);
    const isChurchAdmin = canComment && membership?.role !== "member";

    const send = async () => {
        const body = draft.trim();
        if (!body || !user) return;
        setSending(true);
        try {
            await addComment(postId, user.id, body);
            setDraft("");
            load();
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setSending(false);
        }
    };

    const actionsFor = (comment: PostComment): SheetAction[] => {
        const actions: SheetAction[] = [
            { label: "View profile", icon: "person-outline", onPress: () => router.push(`/user/${comment.user_id}`) },
        ];
        if (comment.user_id !== user?.id)
            actions.push({ label: "Report comment", icon: "flag-outline", onPress: () => setReporting(comment) });
        if (comment.user_id === user?.id || isChurchAdmin)
            actions.push({
                label: "Delete comment",
                icon: "trash-outline",
                destructive: true,
                onPress: async () => {
                    if (
                        !(await confirmAction("Delete this comment?", "", { confirmText: "Delete", destructive: true }))
                    )
                        return;
                    try {
                        await deleteComment(comment.id);
                        setComments((prev) => prev.filter((c) => c.id !== comment.id));
                    } catch (e) {
                        toastError(errorMessage(e));
                    }
                },
            });
        return actions;
    };

    if (loading)
        return (
            <View className="flex-1 bg-primary1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );

    if (!post)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Post" />
                <EmptyState icon="document-outline" title="This post isn't available" />
            </View>
        );

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScreenHeader title="Post" />
            <FlatList
                data={comments.filter((c) => !blocked.includes(c.user_id))}
                keyExtractor={(c) => c.id.toString()}
                contentContainerStyle={{ padding: 16, maxWidth: 720, width: "100%", alignSelf: "center" }}
                ListHeaderComponent={
                    <>
                        <PostCard post={post} linkToDetail={false} onChanged={load} onDeleted={() => router.back()} />
                        <Text className="text-white text-base font-semibold mt-2 mb-3">Comments</Text>
                    </>
                }
                ListEmptyComponent={<Text className="text-secondary6">No comments yet.</Text>}
                renderItem={({ item }) => (
                    <Pressable onLongPress={() => setSelected(item)} className="flex-row gap-3 mb-4">
                        <TouchableOpacity onPress={() => router.push(`/user/${item.user_id}`)}>
                            <Avatar uri={item.author?.imgurl} size={34} />
                        </TouchableOpacity>
                        <View className="flex-1 bg-neutral11 rounded-2xl px-3.5 py-2.5">
                            <View className="flex-row items-center justify-between">
                                <Text className="text-white font-semibold flex-1" numberOfLines={1}>
                                    {displayName(item.author)}
                                </Text>
                                <Text className="text-secondary6 text-xs ml-2">
                                    {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setSelected(item)}
                                    className="ml-2"
                                    accessibilityLabel="Comment options"
                                >
                                    <Ionicons name="ellipsis-horizontal" size={16} color={colorSet.secondary6} />
                                </TouchableOpacity>
                            </View>
                            <Text className="text-white text-base mt-0.5">{item.body}</Text>
                        </View>
                    </Pressable>
                )}
            />
            {canComment ? (
                <View className="flex-row items-end gap-2 px-3 pt-2 pb-6 bg-neutral12">
                    <TextInput
                        value={draft}
                        onChangeText={setDraft}
                        placeholder="Add a comment"
                        placeholderTextColor="#6B6F80"
                        multiline
                        maxLength={1000}
                        style={{
                            flex: 1,
                            backgroundColor: colorSet.neutral11,
                            color: "white",
                            borderRadius: 20,
                            paddingHorizontal: 16,
                            paddingVertical: 10,
                            fontSize: 16,
                            maxHeight: 120,
                        }}
                    />
                    <TouchableOpacity
                        onPress={send}
                        disabled={sending || !draft.trim()}
                        accessibilityLabel="Send comment"
                        className="w-11 h-11 rounded-full items-center justify-center"
                        style={{ backgroundColor: draft.trim() ? colorSet.primary4 : colorSet.neutral11 }}
                    >
                        {sending ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Ionicons name="send" size={18} color="white" />
                        )}
                    </TouchableOpacity>
                </View>
            ) : (
                <Text className="text-secondary6 text-center pb-8 pt-2">Only church members can comment.</Text>
            )}
            <ActionSheet
                visible={!!selected}
                actions={selected ? actionsFor(selected) : []}
                onClose={() => setSelected(null)}
            />
            <ReportSheet
                visible={!!reporting}
                onClose={() => setReporting(null)}
                targetType="comment"
                targetId={reporting?.id ?? ""}
            />
        </KeyboardAvoidingView>
    );
}
