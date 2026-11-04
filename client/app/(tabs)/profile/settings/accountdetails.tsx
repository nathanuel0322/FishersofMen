import React, { useContext, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { colorSet } from "@/components/GlobalStyles";

export default function AccountDetails() {
    const { user } = useContext(AuthContext);
    const [deleting, setDeleting] = useState(false);

    // App Store guideline 5.1.1(v): accounts created in the app must be deletable in the app
    const confirmDelete = () =>
        Alert.alert(
            "Delete your account?",
            "This permanently deletes your profile, posts, comments, likes and follows. It can't be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete Account",
                    style: "destructive",
                    onPress: async () => {
                        setDeleting(true);
                        const { error } = await supabase.rpc("delete_my_account");
                        if (error) {
                            setDeleting(false);
                            console.error("Error deleting account:", error);
                            toastError("Couldn't delete your account, please try again or contact support.");
                            return;
                        }
                        // the auth user is gone; clear the local session (signs out locally even if the
                        // server no longer knows the token)
                        await supabase.auth.signOut({ scope: "local" });
                        toastSuccess("Your account was deleted.");
                    },
                },
            ]
        );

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
                <View className="gap-3">
                    <Text className="text-white text-lg">Delete Account</Text>
                    <Text className="text-secondary6">
                        Permanently delete your account and everything you've posted.
                    </Text>
                    <TouchableOpacity
                        className="items-center justify-center rounded-2xl py-4"
                        style={{ borderWidth: 1, borderColor: colorSet.red7, opacity: deleting ? 0.6 : 1 }}
                        onPress={confirmDelete}
                        disabled={deleting}
                    >
                        {deleting ? (
                            <ActivityIndicator color={colorSet.red7} />
                        ) : (
                            <Text className="text-lg font-semibold" style={{ color: colorSet.red7 }}>
                                Delete Account
                            </Text>
                        )}
                    </TouchableOpacity>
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
