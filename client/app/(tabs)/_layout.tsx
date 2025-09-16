import React, { useContext, useEffect, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import MapsIcon from "../../assets/icons/maps.svg";
import MapsIconChosen from "../../assets/icons/maps-chosen.svg";
import { Tabs } from "expo-router";
import { colorSet } from "../../components/GlobalStyles";
import Ionicons from "@expo/vector-icons/Ionicons";
import "../../global.css";
import Octicons from "@expo/vector-icons/Octicons";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";

export default function TabLayout() {
    const { setChurches } = useContext(AuthContext);
    const { height, width } = useWindowDimensions();
    // iconSizes is screen width * 0.0586666667
    const iconSizes = width * 0.0875;

    useEffect(() => {
        // load churches from supabase
        (async () => {
            const { data, error } = await supabase.from("churches").select("*");
            if (error) {
                console.error("Error fetching churches in layout:", error);
                return;
            }
            // console.log("Fetched churches in layout:", data);
            setChurches(data);
        })();
    }, []);

    return (
        <Tabs
            initialRouteName="maps"
            screenOptions={{
                tabBarShowLabel: false,
                tabBarStyle: {
                    display: "flex",
                    // display: "none",
                    position: "absolute",
                    // left: 80,
                    left: "25%",
                    right: "25%",
                    // right: 0,
                    alignSelf: "center",
                    // marginHorizontal: "auto",
                    // alignSelf: "center",
                    // bottom: 25,
                    // left: 20,
                    // right: 20,
                    elevation: 24,
                    backgroundColor: colorSet.primary1,
                    // borderRadius: 25,
                    // height: 70,
                    // width: "90%",
                    // shadowOffset: {
                    //     width: 0,
                    //     height: 12,
                    // },
                    // shadowOpacity: 0.58,
                    // shadowRadius: 16.0,
                    // opacity: 1,
                    borderTopWidth: 0,
                    borderTopColor: "transparent",
                },
                tabBarActiveBackgroundColor: "transparent",
                tabBarInactiveBackgroundColor: "transparent",
            }}
        >
            <Tabs.Screen
                name="maps"
                options={{
                    title: "Maps",
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={{ top: height > 900 ? height * 0.0145788337 : "auto" }}>
                            {focused ? (
                                <MapsIconChosen width={iconSizes} height={iconSizes} />
                            ) : (
                                <MapsIcon width={iconSizes} height={iconSizes} />
                            )}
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
            <Tabs.Screen
                name="feed"
                options={{
                    headerShown: false,
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={{ top: height > 900 ? height * 0.0145788337 : "auto" }}>
                            {focused ? (
                                <Octicons name="comment-discussion" size={iconSizes * 0.8} color="gray" />
                            ) : (
                                <Octicons name="comment-discussion" size={iconSizes * 0.8} color="white" />
                            )}
                        </View>
                    ),
                }}
            />
            {/* add Church Details screen that wont be clickable in the tab bar */}
            <Tabs.Screen
                name="church-details"
                options={{
                    href: null,
                    // tabBarButton: () => null,
                    headerShown: false,
                    tabBarStyle: { display: "none" },
                }}
            />
        </Tabs>
    );
}
