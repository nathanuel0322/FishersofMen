import { ReactNode } from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { churchPhotoUrl } from "../GlobalFunctions";
import { Church } from "../types";

export default function ChurchRow({
    church,
    subtitle,
    right,
}: {
    church: Church;
    subtitle?: string;
    right?: ReactNode;
}) {
    return (
        <TouchableOpacity
            className="flex-row items-center gap-3 bg-neutral11 rounded-2xl p-3 mb-3"
            onPress={() => router.push(`/church/${church.id}`)}
        >
            <Image
                source={{ uri: churchPhotoUrl(church, 200) }}
                style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: "#0E111C" }}
                resizeMode={church.photo_name ? "cover" : "contain"}
            />
            <View className="flex-1">
                <Text numberOfLines={1} className="text-white text-base font-semibold">
                    {church.name}
                </Text>
                <Text numberOfLines={1} className="text-secondary6 text-sm">
                    {subtitle ?? church.formatted_address}
                </Text>
            </View>
            {right}
        </TouchableOpacity>
    );
}
