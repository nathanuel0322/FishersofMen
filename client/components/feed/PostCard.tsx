import React from "react";
import { Pressable, Text, TouchableOpacity, View } from "react-native";
import { formatDistanceToNow } from "date-fns";
import Foundation from "@expo/vector-icons/Foundation";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router } from "expo-router";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { Post, commentCount, displayName } from "./posts";

export default function PostCard({
    post,
    liked,
    onToggleLike,
    onPress,
    expanded = false,
}: {
    post: Post;
    liked: boolean;
    onToggleLike: () => void;
    // tapping the card body (the feed opens the post); omitted on the post screen itself
    onPress?: () => void;
    // show the full body instead of a preview
    expanded?: boolean;
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={!onPress}
            className="flex flex-col gap-3 p-5 rounded-xl w-full"
            style={{ backgroundColor: colorSet.neutral11 }}
        >
            <TouchableOpacity
                className="flex-row items-center gap-3"
                onPress={() => router.push({ pathname: "/user/[userId]", params: { userId: post.user_id } })}
                accessibilityLabel={`Open ${displayName(post.users)}'s profile`}
            >
                <Avatar uri={post.users?.imgurl} size={44} radius={22} />
                <View>
                    <Text className="text-white font-semibold">{displayName(post.users)}</Text>
                    <Text className="text-xs" style={{ color: "#808080" }}>
                        {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                    </Text>
                </View>
            </TouchableOpacity>
            <Text className="font-bold text-lg text-white">{post.title}</Text>
            <Text className="text-secondary6 text-base" numberOfLines={expanded ? undefined : 6}>
                {post.body}
            </Text>
            <View className="flex-row gap-6 mt-1">
                <TouchableOpacity
                    className="flex-row items-center gap-2"
                    onPress={onToggleLike}
                    accessibilityLabel={liked ? "Unlike" : "Like"}
                    hitSlop={8}
                >
                    <FontAwesome name={liked ? "thumbs-up" : "thumbs-o-up"} size={24} color={liked ? colorSet.primary4 : "#808080"} />
                    <Text className="text-secondary6">{post.likes ?? 0}</Text>
                </TouchableOpacity>
                <View className="flex-row items-center gap-2">
                    <Foundation name="comment" size={24} color="#808080" />
                    <Text className="text-secondary6">{commentCount(post)}</Text>
                </View>
            </View>
        </Pressable>
    );
}
