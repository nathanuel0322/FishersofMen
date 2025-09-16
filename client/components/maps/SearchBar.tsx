import React from "react";
import { View, TextInput } from "react-native";
import SearchIcon from "../../assets/icons/searchicon.svg";
import { colorSet } from "../GlobalStyles";

export default function SearchBar({
    search,
    setSearch,
    onPressFunc,
}: {
    search: string;
    setSearch: React.Dispatch<React.SetStateAction<string>>;
    onPressFunc: () => void;
}) {
    return (
        <View
            style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colorSet.neutral11,
                borderRadius: 18,
            }}
        >
            <TextInput
                style={{
                    fontSize: 16,
                    color: colorSet.neutral5,
                    paddingLeft: "20%", // Add padding to avoid text overlap with the icon
                    paddingRight: "5%",
                    width: "100%",
                    height: "100%",
                }}
                value={search}
                onChangeText={setSearch}
                placeholder="Search"
                placeholderTextColor={colorSet.neutral5}
                autoCapitalize="none"
                onFocus={onPressFunc}
            />
            <SearchIcon
                width={20}
                height={20}
                style={{
                    position: "absolute",
                    left: "7.5%",
                    top: "50%",
                    transform: [{ translateY: -10 }], // Adjust this value as needed
                }}
            />
        </View>
    );
}
