import React from "react";
import { View, TextInput, useWindowDimensions } from "react-native";
import GlobalStyles from "../../GlobalStyles";
import SearchIcon from "../../assets/icons/searchicon.svg";

export default function SearchBar({ search, setSearch, onPressFunc }) {
    const { height } = useWindowDimensions();
    return(
        <View
            style={{
                flex: 1,
                flexDirection: "row",
                alignItems: 'center',
                backgroundColor: GlobalStyles.colorSet.neutral11,
                borderRadius: 18,
            }}
        >
            <TextInput
                style={{
                    fontSize: 16,
                    color: GlobalStyles.colorSet.neutral5,
                    paddingLeft: '20%', // Add padding to avoid text overlap with the icon
                    paddingRight: '5%',
                    width: '100%',
                    height: '100%',
                }}
                value={search}
                onChangeText={setSearch}
                placeholder="Search"
                placeholderTextColor={GlobalStyles.colorSet.neutral5}
                autoCapitalize="none"
                onFocus={onPressFunc}
            />
            <SearchIcon 
                width={20} 
                height={20} 
                style={{ 
                    position: 'absolute', 
                    left: "7.5%", 
                    top: '50%', 
                    transform: [{ translateY: -10 }] // Adjust this value as needed
                }} 
            />
        </View>
    )
}