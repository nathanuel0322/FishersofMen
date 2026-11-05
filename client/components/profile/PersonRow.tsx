import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import Avatar from "@/components/Avatar";
import { PostAuthor } from "@/components/feed/posts";

// A tappable person (opens their profile) with an optional subtitle and actions on the right
export default function PersonRow({
    person,
    subtitle,
    children,
}: {
    person: PostAuthor;
    subtitle?: string;
    children?: React.ReactNode;
}) {
    const secondLine = [person.name && person.username ? `@${person.username}` : null, subtitle || null]
        .filter(Boolean)
        .join(" · ");
    return (
        <View className="flex-row items-center gap-3">
            <TouchableOpacity
                className="flex-row items-center gap-4 flex-1"
                onPress={() => router.push({ pathname: "/user/[userId]", params: { userId: person.id } })}
            >
                <Avatar uri={person.imgurl} size={48} radius={12} />
                <View className="flex-1">
                    <Text className="text-white text-base" numberOfLines={1}>
                        {person.name || person.username || "Unknown user"}
                    </Text>
                    {secondLine ? (
                        <Text className="text-secondary6 text-sm" numberOfLines={1}>
                            {secondLine}
                        </Text>
                    ) : null}
                </View>
            </TouchableOpacity>
            {children}
        </View>
    );
}

// Small pill button used for Add / Accept / Decline / Cancel in people lists
export function PillButton({
    label,
    onPress,
    primary = false,
    disabled = false,
}: {
    label: string;
    onPress: () => void;
    primary?: boolean;
    disabled?: boolean;
}) {
    return (
        <TouchableOpacity
            className={`rounded-xl px-3 py-2 ${primary ? "bg-primary4" : "bg-neutral11"}`}
            style={{ opacity: disabled ? 0.6 : 1 }}
            onPress={onPress}
            disabled={disabled}
        >
            <Text className={`text-white ${primary ? "font-semibold" : ""}`}>{label}</Text>
        </TouchableOpacity>
    );
}
