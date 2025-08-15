import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { createStackNavigator } from "@react-navigation/stack";
import MapsIcon from "../../assets/icons/maps.svg";
import MapsIconChosen from "../../assets/icons/maps-chosen.svg";
import ProfileIcon from "../../assets/icons/profile.svg";
import { Redirect, Tabs } from "expo-router";
import { colorSet } from "../../components/GlobalStyles";
import Ionicons from "@expo/vector-icons/Ionicons";

const Stack = createStackNavigator();

export default function TabLayout() {
    const { height, width } = useWindowDimensions();
    // iconSizes is screen width * 0.0586666667
    const iconSizes = width * 0.106666667;
    const [hideTabBar, setHideTabBar] = useState(false);

    return (
        <Tabs
            initialRouteName="maps"
            screenOptions={{
                tabBarShowLabel: false,
                tabBarStyle: {
                    display: hideTabBar ? "none" : "flex",
                    position: "absolute",
                    // bottom: 25,
                    // left: 20,
                    // right: 20,
                    elevation: 24,
                    backgroundColor: colorSet.primary1,
                    borderRadius: 25,
                    // height: 70,
                    width: "100%",
                    // shadowOffset: {
                    //     width: 0,
                    //     height: 12,
                    // },
                    // shadowOpacity: 0.58,
                    // shadowRadius: 16.0,
                    // opacity: 1,
                },
            }}
        >
            <Tabs.Screen
                name="maps"
                options={{
                    title: "Maps",
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={{ top: height > 900 ? height * 0.0145788337 : "auto" }}>
                            {focused ? <MapsIconChosen /> : <MapsIcon width={iconSizes} height={iconSizes} />}
                        </View>
                    ),
                    headerShown: false,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    headerShown: false,
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={{ top: height > 900 ? height * 0.0145788337 : "auto" }}>
                            {focused ? (
                                <Ionicons name="person" size={iconSizes} color="white" />
                            ) : (
                                <Ionicons name="person-outline" size={iconSizes} color="white" />
                            )}
                        </View>
                    ),
                }}
            />
            <Tabs.Screen name="feed" options={{ headerShown: false }} />
            <Tabs.Screen name="churchdetails" options={{ headerShown: false }} />
        </Tabs>
    );
}
