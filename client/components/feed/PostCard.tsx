import { useContext, useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { formatDistanceToNow } from "date-fns";
import { AuthContext } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";
import { confirmAction, errorMessage, toastError } from "../GlobalFunctions";
import { deletePost, setLiked, setPinned } from "../data/posts";
import { displayName } from "../data/profiles";
import { FeedPost } from "../types";
import Avatar from "../ui/Avatar";
import ActionSheet, { SheetAction } from "../ui/ActionSheet";
import ReportSheet from "../ui/ReportSheet";

export default function PostCard({
    post,
    onChanged,
    onDeleted,
    linkToDetail = true,
}: {
    post: FeedPost;
    onChanged?: () => void;
    onDeleted?: () => void;
    linkToDetail?: boolean;
}) {
    const { user, membership } = useContext(AuthContext);
    const [liked, setLikedState] = useState(post.liked_by_me);
    const [likes, setLikes] = useState(post.like_count);
    const [menuOpen, setMenuOpen] = useState(false);
    const [reporting, setReporting] = useState(false);

    useEffect(() => {
        setLikedState(post.liked_by_me);
        setLikes(post.like_count);
    }, [post.liked_by_me, post.like_count]);

    const isMine = post.user_id === user?.id;
    const isChurchAdmin =
        membership?.status === "active" &&
        String(membership.church_id) === String(post.church_id) &&
        membership.role !== "member";

    const toggleLike = async () => {
        if (!user) return;
        const next = !liked;
        setLikedState(next);
        setLikes((n) => n + (next ? 1 : -1));
        try {
            await setLiked(post.id, user.id, next);
        } catch (e) {
            setLikedState(!next);
            setLikes((n) => n + (next ? -1 : 1));
            toastError(errorMessage(e));
        }
    };

    const actions: SheetAction[] = [
        { label: "View profile", icon: "person-outline", onPress: () => router.push(`/user/${post.user_id}`) },
    ];
    if (isChurchAdmin)
        actions.push({
            label: post.pinned ? "Unpin post" : "Pin to top",
            icon: "pin-outline",
            onPress: async () => {
                try {
                    await setPinned(post.id, !post.pinned);
                    onChanged?.();
                } catch (e) {
                    toastError(errorMessage(e));
                }
            },
        });
    if (!isMine) actions.push({ label: "Report post", icon: "flag-outline", onPress: () => setReporting(true) });
    if (isMine || isChurchAdmin)
        actions.push({
            label: "Delete post",
            icon: "trash-outline",
            destructive: true,
            onPress: async () => {
                if (!(await confirmAction("Delete this post?", "", { confirmText: "Delete", destructive: true })))
                    return;
                try {
                    await deletePost(post.id);
                    onDeleted?.();
                } catch (e) {
                    toastError(errorMessage(e));
                }
            },
        });

    const open = () => linkToDetail && router.push(`/post/${post.id}`);

    return (
        <View
            className="bg-neutral11 rounded-2xl p-4 mb-3"
            style={post.is_announcement ? { borderWidth: 1, borderColor: colorSet.primary4 } : undefined}
        >
            {(post.pinned || post.is_announcement) && (
                <View className="flex-row items-center gap-1.5 mb-2">
                    <Ionicons name={post.is_announcement ? "megaphone" : "pin"} size={14} color={colorSet.primary4} />
                    <Text style={{ color: colorSet.primary4, fontSize: 12, fontWeight: "700" }}>
                        {post.is_announcement ? "ANNOUNCEMENT" : "PINNED"}
                    </Text>
                </View>
            )}
            <View className="flex-row items-center gap-3">
                <TouchableOpacity onPress={() => router.push(`/user/${post.user_id}`)}>
                    <Avatar uri={post.author?.imgurl} size={40} />
                </TouchableOpacity>
                <View className="flex-1">
                    <Text className="text-white font-semibold" numberOfLines={1}>
                        {displayName(post.author)}
                    </Text>
                    <Text className="text-secondary6 text-xs">
                        {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                    </Text>
                </View>
                <TouchableOpacity onPress={() => setMenuOpen(true)} accessibilityLabel="Post options" className="p-1">
                    <Ionicons name="ellipsis-horizontal" size={20} color={colorSet.secondary6} />
                </TouchableOpacity>
            </View>
            <TouchableOpacity activeOpacity={linkToDetail ? 0.7 : 1} onPress={open} className="mt-3">
                {!!post.title && <Text className="text-white text-lg font-bold mb-1">{post.title}</Text>}
                <Text className="text-white text-base leading-6" numberOfLines={linkToDetail ? 8 : undefined}>
                    {post.body}
                </Text>
            </TouchableOpacity>
            <View className="flex-row gap-6 mt-4">
                <TouchableOpacity
                    onPress={toggleLike}
                    className="flex-row items-center gap-1.5"
                    accessibilityLabel="Like"
                >
                    <Ionicons
                        name={liked ? "heart" : "heart-outline"}
                        size={22}
                        color={liked ? colorSet.accent1 : colorSet.secondary6}
                    />
                    <Text className="text-secondary6">{likes}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={open}
                    className="flex-row items-center gap-1.5"
                    accessibilityLabel="Comments"
                >
                    <Ionicons name="chatbubble-outline" size={20} color={colorSet.secondary6} />
                    <Text className="text-secondary6">{post.comment_count}</Text>
                </TouchableOpacity>
            </View>
            <ActionSheet visible={menuOpen} actions={actions} onClose={() => setMenuOpen(false)} />
            <ReportSheet visible={reporting} onClose={() => setReporting(false)} targetType="post" targetId={post.id} />
        </View>
    );
}
