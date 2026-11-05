import React from "react";
import { Stack } from "expo-router";

// The church admin area: churches you manage, then a dashboard per church with its profile,
// members and reports
export default function ChurchAdminStack() {
    return <Stack screenOptions={{ headerShown: false }} />;
}
