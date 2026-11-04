import React, { useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from "react-native";
import { supabase } from "@/supabase";
import { colorSet } from "./GlobalStyles";
import { toastError, toastSuccess } from "./GlobalFunctions";

// Supabase's default minimum; raise it here if the project's auth settings require more
const MIN_PASSWORD_LENGTH = 6;

export default function ChangePasswordForm({
    submitLabel = "Update Password",
    onSuccess,
}: {
    submitLabel?: string;
    onSuccess?: () => void;
}) {
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async () => {
        if (saving) return;
        if (password.length < MIN_PASSWORD_LENGTH) {
            toastError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
            return;
        }
        if (password !== confirmPassword) {
            toastError("Passwords don't match!");
            return;
        }
        setSaving(true);
        const { error } = await supabase.auth.updateUser({ password });
        setSaving(false);
        if (error) {
            toastError(error.message);
            return;
        }
        setPassword("");
        setConfirmPassword("");
        toastSuccess("Password updated!");
        onSuccess?.();
    };

    return (
        <View className="gap-4">
            <PasswordInput value={password} onChangeText={setPassword} placeholder="New password" />
            <PasswordInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" />
            <TouchableOpacity
                className="items-center justify-center rounded-2xl py-4"
                style={{ backgroundColor: colorSet.primary4, opacity: saving ? 0.6 : 1 }}
                onPress={submit}
                disabled={saving}
            >
                {saving ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <Text className="text-white text-lg font-semibold">{submitLabel}</Text>
                )}
            </TouchableOpacity>
        </View>
    );
}

function PasswordInput(props: React.ComponentProps<typeof TextInput>) {
    return (
        <TextInput
            className="rounded-xl px-4 py-3 text-white text-base"
            style={{ backgroundColor: colorSet.neutral11 }}
            placeholderTextColor="#808080"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            {...props}
        />
    );
}
