import { ReactNode } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";

export default function EmptyState({
    icon,
    title,
    subtitle,
    action,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    subtitle?: string;
    action?: ReactNode;
}) {
    return (
        <View className="items-center justify-center px-8 py-12 gap-3">
            <Ionicons name={icon} size={44} color={colorSet.secondary6} />
            <Text className="text-white text-lg font-semibold text-center">{title}</Text>
            {subtitle && <Text className="text-secondary6 text-center">{subtitle}</Text>}
            {action && <View className="mt-2">{action}</View>}
        </View>
    );
}
