import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { colorSet } from "@/components/GlobalStyles";
import { ChurchEvent } from "./events";

export default function EventCard({ event, onDelete }: { event: ChurchEvent; onDelete?: () => void }) {
    const start = new Date(event.starts_at);
    return (
        <View className="w-full rounded-2xl bg-neutral11 p-4 gap-1">
            <View className="flex-row items-start gap-3">
                <View className="flex-1 gap-1">
                    <Text className="text-white text-base font-semibold">{event.title}</Text>
                    <Text className="text-secondary6 text-sm">{format(start, "EEE, MMM d · h:mm a")}</Text>
                    {!!event.location && <Text className="text-secondary6 text-sm">{event.location}</Text>}
                </View>
                {onDelete && (
                    <Pressable onPress={onDelete} hitSlop={12} accessibilityLabel={`Delete ${event.title}`}>
                        <Ionicons name="trash-outline" size={20} color={colorSet.red7} />
                    </Pressable>
                )}
            </View>
            {!!event.description && <Text className="text-neutral5 mt-1">{event.description}</Text>}
        </View>
    );
}
