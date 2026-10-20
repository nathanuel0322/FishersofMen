import { Text, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { format } from "date-fns";
import { colorSet } from "../GlobalStyles";
import { ChurchEvent } from "../types";

export default function EventCard({ event, onDelete }: { event: ChurchEvent; onDelete?: () => void }) {
    const start = new Date(event.starts_at);
    return (
        <View className="flex-row bg-neutral11 rounded-2xl p-4 mb-3 gap-4">
            <View
                className="items-center justify-center rounded-xl px-3 py-2"
                style={{ backgroundColor: colorSet.neutral12 }}
            >
                <Text style={{ color: colorSet.primary4, fontWeight: "700", fontSize: 12 }}>
                    {format(start, "MMM").toUpperCase()}
                </Text>
                <Text className="text-white text-2xl font-bold">{format(start, "d")}</Text>
            </View>
            <View className="flex-1">
                <Text className="text-white text-base font-semibold">{event.title}</Text>
                <Text className="text-secondary6 text-sm mt-0.5">
                    {format(start, "EEEE, h:mm a")}
                    {event.ends_at ? ` – ${format(new Date(event.ends_at), "h:mm a")}` : ""}
                </Text>
                {event.location && (
                    <View className="flex-row items-center gap-1 mt-1">
                        <MaterialIcons name="place" size={14} color={colorSet.secondary6} />
                        <Text className="text-secondary6 text-sm">{event.location}</Text>
                    </View>
                )}
                {event.description && <Text className="text-secondary6 text-sm mt-2">{event.description}</Text>}
            </View>
            {onDelete && (
                <TouchableOpacity onPress={onDelete} accessibilityLabel="Delete event">
                    <Ionicons name="trash-outline" size={20} color={colorSet.red7} />
                </TouchableOpacity>
            )}
        </View>
    );
}
