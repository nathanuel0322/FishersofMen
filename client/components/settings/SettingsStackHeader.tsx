import React from "react";
import { Text, View, TouchableOpacity, StyleSheet, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";
import { router } from "expo-router";

// Back button, centered title, and an optional action on the right (an invisible placeholder keeps
// the title centered when there isn't one).
export default function SettingsStackHeader({
    currentPage,
    hideLeftButton = false,
    right,
}: {
    currentPage: string;
    hideLeftButton?: boolean;
    /** @deprecated no-op; the right side is empty unless `right` is given */
    hideRightButton?: boolean;
    right?: { icon: React.ReactNode; onPress: () => void; accessibilityLabel: string };
}) {
    const { height } = useWindowDimensions();

    return (
        <View style={[sshstyles.mainview, { height: height * 0.15 }]}>
            <TouchableOpacity
                style={[
                    sshstyles.pressable,
                    {
                        opacity: hideLeftButton ? 0 : 1,
                        backgroundColor: colorSet.neutral11,
                        marginTop: "5%",
                    },
                ]}
                disabled={hideLeftButton}
                onPress={() => router.back()}
                accessibilityLabel="Back"
            >
                <Ionicons name="chevron-back" size={30} color="white" />
            </TouchableOpacity>
            <Text style={{ color: "white", fontSize: 20, marginTop: "5%", flexShrink: 1 }} numberOfLines={1}>
                {currentPage}
            </Text>
            <TouchableOpacity
                style={[
                    sshstyles.pressable,
                    { backgroundColor: right ? colorSet.neutral11 : "transparent", marginTop: "5%" },
                ]}
                disabled={!right}
                onPress={right?.onPress}
                accessibilityLabel={right?.accessibilityLabel}
            >
                {right?.icon}
            </TouchableOpacity>
        </View>
    );
}

const sshstyles = StyleSheet.create({
    mainview: {
        backgroundColor: colorSet.neutral12,
        flexDirection: "row",
        width: "100%",
        alignItems: "center",
        justifyContent: "space-around",
    },
    pressable: {
        width: "13.5%",
        height: "40%",
        borderRadius: 999,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
});
