import React from "react";
import { Stack } from "expo-router";

export default function SettingsStack() {
    return (
        <Stack initialRouteName="index">
            <Stack.Screen name="index" options={{ headerShown: false, title: "Settings" }} />
            <Stack.Screen name="accountdetails" options={{ headerShown: false, title: "Account Details" }} />
            <Stack.Screen name="blockedaccounts" options={{ headerShown: false, title: "Blocked Accounts" }} />
            <Stack.Screen name="privacy" options={{ headerShown: false, title: "Privacy" }} />
        </Stack>
    );
}
