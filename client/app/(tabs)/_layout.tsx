import React, { useContext, useEffect } from "react";
import { View, useWindowDimensions } from "react-native";
import MapsIcon from "../../assets/icons/maps.svg";
import MapsIconChosen from "../../assets/icons/maps-chosen.svg";
import { Tabs } from "expo-router";
import { colorSet, tabBarStyle } from "../../components/GlobalStyles";
import Ionicons from "@expo/vector-icons/Ionicons";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { toastError } from "@/components/GlobalFunctions";
import { listIncomingRequests } from "@/components/data/social";

export default function TabLayout() {
    const { setChurches, user } = useContext(AuthContext);
    const { height, width } = useWindowDimensions();
    // Four icons share the bar, so cap their size on wide (web) screens.
    const iconSizes = Math.min(width * 0.075, 32);
    const [requestCount, setRequestCount] = React.useState(0);

    useEffect(() => {
        // load churches from supabase
        (async () => {
            const { data, error } = await supabase.from("churches").select("*");
            if (error) {
                console.error("Error fetching churches in layout:", error);
                toastError("Couldn't load churches, please try again later");
                return;
            }
            setChurches(data);
        })();
    }, []);

    // Badge the People tab with pending follow requests, live.
    useEffect(() => {
        if (!user) return;
        const load = () =>
            listIncomingRequests(user.id)
                .then((requests) => setRequestCount(requests.length))
                .catch(() => {});
        load();
        const channel = supabase
            .channel(`follow-requests-${user.id}`)
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "follows", filter: `following_id=eq.${user.id}` },
                load
            )
            .subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);

    const iconWrap = { top: height > 900 ? height * 0.0145788337 : ("auto" as const) };

    return (
        <Tabs
            initialRouteName="maps"
            screenOptions={{
                tabBarShowLabel: false,
                tabBarStyle,
                tabBarActiveBackgroundColor: "transparent",
                tabBarInactiveBackgroundColor: "transparent",
                headerShown: false,
                sceneStyle: { backgroundColor: colorSet.primary1 },
            }}
        >
            <Tabs.Screen
                name="maps"
                options={{
                    title: "Maps",
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={iconWrap}>
                            {focused ? (
                                <MapsIconChosen width={iconSizes} height={iconSizes} />
                            ) : (
                                <MapsIcon width={iconSizes} height={iconSizes} />
                            )}
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="feed"
                options={{
                    title: "Feed",
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={iconWrap}>
                            <Ionicons
                                name={focused ? "chatbubbles" : "chatbubbles-outline"}
                                size={iconSizes * 0.9}
                                color="white"
                            />
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="people"
                options={{
                    title: "People",
                    tabBarBadge: requestCount > 0 ? requestCount : undefined,
                    tabBarBadgeStyle: { backgroundColor: colorSet.accent1, color: "white" },
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={iconWrap}>
                            <Ionicons name={focused ? "people" : "people-outline"} size={iconSizes} color="white" />
                        </View>
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: "Profile",
                    tabBarIcon: ({ focused }: { focused: boolean }) => (
                        <View style={iconWrap}>
                            <Ionicons name={focused ? "person" : "person-outline"} size={iconSizes} color="white" />
                        </View>
                    ),
                }}
            />
        </Tabs>
    );
}
