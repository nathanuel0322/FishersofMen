import { useContext, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";

/**
 * Sets a new password, either after opening the reset email's link (AuthProvider signs in from it) or when signed in.
 */
export default function ResetPassword() {
    const { session } = useContext(AuthContext);
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [saving, setSaving] = useState(false);

    const save = async () => {
        if (password.length < 8) return toastError("Passwords must be at least 8 characters.");
        if (password !== confirmPassword) return toastError("Passwords don't match.");
        setSaving(true);
        const { error } = await supabase.auth.updateUser({ password });
        setSaving(false);
        if (error) return toastError(error.message);
        toastSuccess("Password updated.");
        router.replace("/maps");
    };

    if (!session)
        return (
            <View className="flex-1 items-center justify-center px-8 gap-4 bg-primary1">
                <ActivityIndicator size="large" color={colorSet.white} />
                <Text className="text-secondary6 text-center">Opening your reset link…</Text>
            </View>
        );

    return (
        <View className="flex-1 items-center px-8 pt-10 bg-primary1">
            <FormInput
                labelValue={password}
                onChangeText={setPassword}
                placeholderText="New password (8+ characters)"
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
            />
            <FormInput
                labelValue={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholderText="Confirm new password"
                secureTextEntry
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={save}
            />
            <FormButton buttonTitle="Save Password" onPress={save} loading={saving} />
        </View>
    );
}
