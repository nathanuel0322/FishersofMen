import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import Avatar from "../Avatar";
import { Person } from "./people";

/** A person's avatar and name linking to their profile, with an optional action on the right. */
export default function PersonRow({
    person,
    subtitle,
    trailing,
}: {
    person: Person;
    subtitle?: string;
    trailing?: React.ReactNode;
}) {
    return (
        <View className="flex-row items-center px-5 py-3 gap-3 border-b border-neutral11">
            <TouchableOpacity
                className="flex-row items-center gap-3 flex-1"
                onPress={() => router.push({ pathname: "/user/[id]", params: { id: person.id } })}
                accessibilityLabel={`@${person.username}`}
            >
                <Avatar uri={person.imgurl} size={44} />
                <View className="flex-1">
                    <Text className="text-white text-base font-semibold" numberOfLines={1}>
                        {person.name || `@${person.username}`}
                    </Text>
                    <Text className="text-secondary6 text-sm" numberOfLines={1}>
                        @{person.username}
                        {subtitle ? `  ·  ${subtitle}` : ""}
                    </Text>
                </View>
            </TouchableOpacity>
            {trailing}
        </View>
    );
}
