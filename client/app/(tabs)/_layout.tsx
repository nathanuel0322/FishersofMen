import { ColorValue } from "react-native";
import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colorSet } from "../../components/GlobalStyles";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const tabIcon =
    (name: IconName, focusedName: IconName) =>
    ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
        <Ionicons name={focused ? focusedName : name} size={size} color={color as string} />
    );

export default function TabLayout() {
    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: colorSet.primary4,
                tabBarInactiveTintColor: colorSet.secondary6,
                tabBarStyle: { backgroundColor: colorSet.neutral12, borderTopColor: colorSet.neutral11 },
                headerStyle: { backgroundColor: colorSet.primary1 },
                headerTintColor: colorSet.white,
                headerShadowVisible: false,
            }}
        >
            <Tabs.Screen
                name="maps"
                options={{ title: "Churches", headerShown: false, tabBarIcon: tabIcon("map-outline", "map") }}
            />
            <Tabs.Screen
                name="feed"
                options={{ title: "Feed", tabBarLabel: "Feed", tabBarIcon: tabIcon("chatbubbles-outline", "chatbubbles") }}
            />
            <Tabs.Screen
                name="profile"
                options={{ title: "Profile", tabBarLabel: "Profile", tabBarIcon: tabIcon("person-outline", "person") }}
            />
        </Tabs>
    );
}
