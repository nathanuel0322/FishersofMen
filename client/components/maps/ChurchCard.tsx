import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Church } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";

export function ChurchCard({
    church,
    width,
    selected,
    onPress,
}: {
    church: Church;
    width: number;
    selected: boolean;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            style={[styles.card, { width }, selected && styles.selected]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${church.name}. Open details`}
        >
            <ChurchThumbnail church={church} size={56} />
            <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Text numberOfLines={1} style={[styles.title, { flexShrink: 1 }]}>
                        {church.name}
                    </Text>
                    {church.verified && (
                        <Ionicons name="checkmark-circle" size={16} color={colorSet.cyan6} accessibilityLabel="Verified" />
                    )}
                </View>
                <Text numberOfLines={2} style={styles.subtitle}>
                    {church.formatted_address ?? church.denomination ?? "Address not listed"}
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colorSet.secondary6} />
        </TouchableOpacity>
    );
}

export function ChurchThumbnail({ church, size }: { church: Church; size: number }) {
    if (church.photo_url)
        return <Image source={{ uri: church.photo_url }} style={{ width: size, height: size, borderRadius: 12 }} />;
    return (
        <View
            style={{
                width: size,
                height: size,
                borderRadius: 12,
                backgroundColor: colorSet.neutral12,
                alignItems: "center",
                justifyContent: "center",
            }}
        >
            <MaterialCommunityIcons name="church" size={size * 0.5} color={colorSet.primary4} />
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: 16,
        backgroundColor: colorSet.neutral11,
        borderWidth: 2,
        borderColor: "transparent",
        shadowColor: "#000",
        shadowOpacity: 0.35,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
    },
    selected: {
        borderColor: colorSet.primary4,
    },
    title: {
        color: colorSet.white,
        fontSize: 16,
        fontWeight: "600",
    },
    subtitle: {
        color: colorSet.secondary6,
        fontSize: 13,
        marginTop: 2,
    },
});
