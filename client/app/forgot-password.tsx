import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";

export default function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [sending, setSending] = useState(false);

    const sendReset = async () => {
        if (!email.trim()) return toastError("Please enter your email.");
        setSending(true);
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: Linking.createURL("/reset-password"),
        });
        setSending(false);
        if (error) return toastError(error.message);
        toastSuccess("If that email has an account, a reset link is on its way.");
        router.back();
    };

    return (
        <View className="flex-1 items-center px-8 pt-10 bg-primary1">
            <Text className="text-secondary6 text-base text-center mb-8">
                Enter the email you signed up with and we'll send you a link to choose a new password.
            </Text>
            <FormInput
                labelValue={email}
                onChangeText={setEmail}
                placeholderText="Email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={sendReset}
            />
            <FormButton buttonTitle="Send Reset Link" onPress={sendReset} loading={sending} />
        </View>
    );
}
