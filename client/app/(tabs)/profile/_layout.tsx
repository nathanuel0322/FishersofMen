import React from "react";
import { Stack } from "expo-router";

const ProfileStack = () => {
    return (
        <Stack initialRouteName="index">
            <Stack.Screen name="index" options={{ header: () => null, title: "Profile" }} />
            <Stack.Screen name="settings" options={{ header: () => null }} />
            <Stack.Screen name="edit" options={{ header: () => null, title: "Edit Profile" }} />
        </Stack>
    );
};

export default ProfileStack;
