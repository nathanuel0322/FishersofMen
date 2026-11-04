import React, { useContext } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { colorSet } from "@/components/GlobalStyles";

export default function AccountDetails() {
    const { user } = useContext(AuthContext);

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage="Account Details" hideRightButton={true} />
            <ScrollView contentContainerClassName="px-6 pt-6 pb-32 gap-8" keyboardShouldPersistTaps="handled">
                <View className="gap-4">
                    <Text className="text-white text-lg">Account</Text>
                    <Row label="Email" value={user?.email} />
                    <Row label="Username" value={user?.username} />
                </View>
                <View className="gap-4">
                    <Text className="text-white text-lg">Change Password</Text>
                    <ChangePasswordForm />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function Row({ label, value }: { label: string; value?: string }) {
    return (
        <View className="rounded-xl px-4 py-3 gap-1" style={{ backgroundColor: colorSet.neutral11 }}>
            <Text className="text-secondary6 text-sm">{label}</Text>
            <Text className="text-white text-base">{value || "—"}</Text>
        </View>
    );
}
