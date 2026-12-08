import { useContext } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { router, Href } from "expo-router";
import Constants from "expo-constants";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsRow from "@/components/settings/SettingsRow";

export default function Settings() {
    const { logout } = useContext(AuthContext);
    const go = (href: Href) => () => router.push(href);

    return (
        <ScrollView className="bg-primary1">
            <SettingsRow icon="lock-closed-outline" label="Privacy" onPress={go("/settings/privacy")} />
            <SettingsRow icon="ban-outline" label="Blocked Accounts" onPress={go("/settings/blocked")} />
            <SettingsRow icon="person-circle-outline" label="Account" onPress={go("/settings/account")} />
            <SettingsRow icon="document-text-outline" label="Terms & Privacy" onPress={go("/legal")} />
            <SettingsRow
                icon="log-out-outline"
                label="Log Out"
                destructive
                trailing={null}
                onPress={() =>
                    Alert.alert("Log out?", undefined, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Log Out", style: "destructive", onPress: logout },
                    ])
                }
            />
            <View className="items-center mt-8">
                <Text className="text-secondary6 text-xs">Fishers of Men v{Constants.expoConfig?.version}</Text>
                <Text className="text-secondary6 text-xs mt-1">"Follow me, and I will make you fishers of men." — Matthew 4:19</Text>
            </View>
        </ScrollView>
    );
}
