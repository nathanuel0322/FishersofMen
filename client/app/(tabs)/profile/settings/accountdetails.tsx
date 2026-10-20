import React, { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { supabase } from "../../../../supabase";
import { AuthContext } from "../../../../components/authentication/AuthProvider";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { confirmAction, errorMessage, toastError, toastSuccess } from "../../../../components/GlobalFunctions";
import Field from "../../../../components/ui/Field";
import Button from "../../../../components/ui/Button";

export default function AccountDetails() {
    const { user } = useContext(AuthContext);
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const changePassword = async () => {
        if (password.length < 6) {
            toastError("Passwords need at least 6 characters");
            return;
        }
        if (password !== confirmPassword) {
            toastError("Passwords don't match!");
            return;
        }
        setSavingPassword(true);
        const { error } = await supabase.auth.updateUser({ password });
        setSavingPassword(false);
        if (error) toastError(error.message);
        else {
            toastSuccess("Password updated");
            setPassword("");
            setConfirmPassword("");
        }
    };

    const deleteAccount = async () => {
        const ok = await confirmAction(
            "Delete your account?",
            "This permanently deletes your profile, posts, comments, messages and connections. This can't be undone.",
            { confirmText: "Delete", destructive: true }
        );
        if (!ok) return;
        setDeleting(true);
        try {
            const { error } = await supabase.rpc("delete_own_account");
            if (error) throw new Error(error.message);
            await supabase.auth.signOut();
            toastSuccess("Your account was deleted");
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setDeleting(false);
        }
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage={"Account Details"} hideRightButton={true} />
            <ScrollView
                contentContainerStyle={{
                    padding: 20,
                    paddingBottom: 60,
                    maxWidth: 600,
                    width: "100%",
                    alignSelf: "center",
                }}
            >
                <View className="bg-neutral11 rounded-2xl p-4 mb-8 gap-3">
                    <View>
                        <Text className="text-secondary6 text-sm">Email</Text>
                        <Text className="text-white text-base">{user?.email}</Text>
                    </View>
                    <View>
                        <Text className="text-secondary6 text-sm">Username</Text>
                        <Text className="text-white text-base">{user?.username ? `@${user.username}` : "Not set"}</Text>
                    </View>
                </View>

                <Text className="text-white text-lg font-semibold mb-3">Change password</Text>
                <Field
                    label="New password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                />
                <Field
                    label="Confirm new password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    autoCapitalize="none"
                />
                <Button title="Update password" onPress={changePassword} loading={savingPassword} />

                <Text className="text-white text-lg font-semibold mt-10 mb-2">Delete account</Text>
                <Text className="text-secondary6 mb-4">
                    Permanently remove your account and everything you've shared. If you own a church, transfer
                    ownership first.
                </Text>
                <Button
                    title="Delete my account"
                    variant="danger"
                    icon="trash"
                    onPress={deleteAccount}
                    loading={deleting}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
