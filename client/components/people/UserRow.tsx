import { ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import Avatar from "../ui/Avatar";
import { displayName } from "../data/profiles";
import { Profile } from "../types";

export default function UserRow({
    profile,
    subtitle,
    right,
    onPress,
}: {
    profile: Profile;
    subtitle?: string;
    right?: ReactNode;
    onPress?: () => void;
}) {
    return (
        <TouchableOpacity
            className="flex-row items-center px-4 py-3 gap-3"
            onPress={onPress ?? (() => router.push(`/user/${profile.id}`))}
        >
            <Avatar uri={profile.imgurl} size={48} />
            <View className="flex-1">
                <Text numberOfLines={1} className="text-white text-base font-semibold">
                    {displayName(profile)}
                </Text>
                <Text numberOfLines={1} className="text-secondary6 text-sm">
                    {subtitle ?? (profile.username ? `@${profile.username}` : "")}
                </Text>
            </View>
            {right}
        </TouchableOpacity>
    );
}
