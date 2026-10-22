import React from "react";
import { View, TextInput, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";

export default function SearchBar({
    search,
    setSearch,
}: {
    search: string;
    setSearch: React.Dispatch<React.SetStateAction<string>>;
}) {
    return (
        <View
            style={{
                height: 52,
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colorSet.neutral11,
                borderRadius: 18,
                paddingHorizontal: 16,
                gap: 10,
            }}
        >
            <Ionicons name="search" size={20} color={colorSet.neutral5} />
            <TextInput
                style={{ flex: 1, height: "100%", fontSize: 16, color: colorSet.white }}
                value={search}
                onChangeText={setSearch}
                placeholder="Search churches by name or address"
                placeholderTextColor={colorSet.secondary6}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel="Search churches"
            />
            {search.length > 0 && (
                <TouchableOpacity accessibilityLabel="Clear search" onPress={() => setSearch("")}>
                    <Ionicons name="close-circle" size={20} color={colorSet.secondary6} />
                </TouchableOpacity>
            )}
        </View>
    );
}
