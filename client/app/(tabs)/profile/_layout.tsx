import React from "react";
import { Stack } from "expo-router";

const ProfileStack = () => {
    return (
        <Stack initialRouteName="index">
            <Stack.Screen name="index" options={{ header: () => null, title: "Profile" }} />
            <Stack.Screen name="settings" options={{ header: () => null }} />
        </Stack>
    );
};

export default ProfileStack;
