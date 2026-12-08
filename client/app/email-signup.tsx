import { useState } from "react";
import { Text, TouchableOpacity, Image, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess, USERNAME_PATTERN } from "@/components/GlobalFunctions";
import { GlobalStyles } from "@/components/GlobalStyles";

export default function SignupScreen() {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const signUp = async () => {
        const cleanUsername = username.trim().toLowerCase();
        if (!email.trim() || !cleanUsername || !password || !confirmPassword) return toastError("Please fill in all fields.");
        if (!USERNAME_PATTERN.test(cleanUsername))
            return toastError("Usernames are 3–30 characters: letters, numbers, periods and underscores.");
        if (password.length < 8) return toastError("Passwords must be at least 8 characters.");
        if (password !== confirmPassword) return toastError("Passwords don't match.");

        setSubmitting(true);
        try {
            const { data: available, error: availabilityError } = await supabase.rpc("username_available", {
                candidate: cleanUsername,
            });
            if (availabilityError) throw availabilityError;
            if (!available) return toastError("That username is taken.");

            // The database creates the profile row from this metadata (see handle_new_user).
            const { data, error } = await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: { data: { username: cleanUsername } },
            });
            if (error) throw error;
            if (!data.session) {
                toastSuccess("Check your email to confirm your account, then sign in.");
                router.replace("/email-login");
            }
        } catch (error) {
            toastError((error as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView style={GlobalStyles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <ScrollView
                contentContainerClassName="flex-grow items-center justify-center px-8 py-12"
                keyboardShouldPersistTaps="handled"
            >
                <Image source={require("../assets/images/mainicon.jpeg")} style={[GlobalStyles.auth_image, { width: 120, height: 125, marginBottom: 20 }]} />
                <Text className="text-2xl mb-8 text-white">Create an Account</Text>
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
                    labelValue={username}
                    onChangeText={setUsername}
                    placeholderText="Username"
                    autoCapitalize="none"
                    autoComplete="username-new"
                    textContentType="username"
                    autoCorrect={false}
                />
                <FormInput
                    labelValue={password}
                    onChangeText={setPassword}
                    placeholderText="Password (8+ characters)"
                    secureTextEntry
                    autoComplete="new-password"
                    textContentType="newPassword"
                />
                <FormInput
                    labelValue={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholderText="Confirm Password"
                    secureTextEntry
                    textContentType="newPassword"
                    returnKeyType="go"
                    onSubmitEditing={signUp}
                />
                <FormButton buttonTitle="Sign Up" onPress={signUp} loading={submitting} />
                <Text className="text-secondary6 text-center text-sm mt-4 max-w-[320px]">
                    By signing up you agree to our{" "}
                    <Text className="text-accent1" onPress={() => router.push("/legal")}>
                        Terms, Community Guidelines and Privacy Policy
                    </Text>
                    . Abusive or objectionable content isn't tolerated.
                </Text>
                <TouchableOpacity className="mt-6" onPress={() => router.replace("/email-login")}>
                    <Text className="text-lg font-medium text-accent1">Have an account? Sign In</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
