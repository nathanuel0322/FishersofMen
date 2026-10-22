import { ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

// Back button, centered title and an optional action on the right.
export default function ScreenHeader({
    title,
    right,
    onBack,
    hideBack = false,
}: {
    title?: string;
    right?: ReactNode;
    onBack?: () => void;
    hideBack?: boolean;
}) {
    const goBack = () => {
        if (onBack) onBack();
        else if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/maps");
    };

    return (
        <View className="flex-row items-center justify-between px-4 pt-3 pb-3 bg-primary1">
            <View className="w-12">
                {!hideBack && (
                    <TouchableOpacity
                        onPress={goBack}
                        className="w-12 h-12 rounded-2xl bg-neutral11 items-center justify-center"
                        accessibilityLabel="Go back"
                    >
                        <Ionicons name="chevron-back" size={24} color="white" />
                    </TouchableOpacity>
                )}
            </View>
            <Text numberOfLines={1} className="flex-1 text-center text-white text-lg font-semibold mx-2">
                {title}
            </Text>
            <View className="w-12 items-end">{right}</View>
        </View>
    );
}

export function HeaderIconButton({
    icon,
    onPress,
    label,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    label: string;
}) {
    return (
        <TouchableOpacity
            onPress={onPress}
            className="w-12 h-12 rounded-2xl bg-neutral11 items-center justify-center"
            accessibilityLabel={label}
        >
            <Ionicons name={icon} size={22} color="white" />
        </TouchableOpacity>
    );
}
