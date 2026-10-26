import { useState } from "react";
import { Text, TouchableOpacity, Image, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { GlobalStyles } from "@/components/GlobalStyles";
import { supabase } from "@/supabase";
import { toastError } from "@/components/GlobalFunctions";

export default function LoginScreen() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const signIn = async () => {
        if (!email.trim() || !password) {
            toastError("Please enter your email and password.");
            return;
        }
        setSubmitting(true);
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        setSubmitting(false);
        // The root layout switches to the app when the session arrives.
        if (error) toastError(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
    };

    return (
        <KeyboardAvoidingView style={GlobalStyles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <ScrollView
                contentContainerClassName="flex-grow items-center justify-center px-8"
                keyboardShouldPersistTaps="handled"
            >
                <Image source={require("../assets/images/mainicon.jpeg")} style={GlobalStyles.auth_image} />
                <FormInput
                    labelValue={email}
                    onChangeText={setEmail}
                    placeholderText="Email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    autoCorrect={false}
                />
                <FormInput
                    labelValue={password}
                    onChangeText={setPassword}
                    placeholderText="Password"
                    secureTextEntry
                    autoComplete="current-password"
                    textContentType="password"
                    returnKeyType="go"
                    onSubmitEditing={signIn}
                />
                <FormButton buttonTitle="Sign In" onPress={signIn} loading={submitting} />
                <TouchableOpacity className="mt-6" onPress={() => router.push("/forgot-password")}>
                    <Text className="text-base text-secondary6">Forgot password?</Text>
                </TouchableOpacity>
                <TouchableOpacity className="mt-6" onPress={() => router.replace("/email-signup")}>
                    <Text className="text-lg font-medium text-accent1">Don't have an account? Create one</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
