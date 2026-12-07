import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";

export default function MemberRow({
    imgurl,
    name,
    username,
    badge,
    subtitle,
    onPress,
    actionLabel,
}: {
    imgurl: string | null;
    name: string | null;
    username: string;
    badge?: string | null;
    subtitle?: string;
    onPress?: () => void;
    actionLabel?: string;
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={!onPress}
            className="flex-row items-center gap-3 py-2"
            accessibilityLabel={actionLabel ?? name ?? username}
        >
            <Avatar uri={imgurl} size={40} />
            <View className="flex-1">
                <Text className="text-white">{name || `@${username}`}</Text>
                <Text className="text-secondary6 text-xs">
                    @{username}
                    {subtitle ? ` · ${subtitle}` : ""}
                </Text>
            </View>
            {!!badge && (
                <View className="rounded-full bg-neutral11 px-2 py-1">
                    <Text className="text-white text-xs capitalize">{badge}</Text>
                </View>
            )}
            {onPress && <Ionicons name="ellipsis-horizontal" size={20} color={colorSet.secondary6} />}
        </Pressable>
    );
}
