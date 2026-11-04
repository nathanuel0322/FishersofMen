import { useContext, useState } from "react";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { colorSet, GlobalStyles } from "@/components/GlobalStyles";
import { PRIVACY_POLICY_URL, TERMS_URL, openLegalLink } from "@/constants/legal";

const SignupScreen = () => {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const { refreshUser } = useContext(AuthContext);

    return (
        <KeyboardAvoidingView
            className="mt-[-75px]"
            style={GlobalStyles.container}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Image source={require("../assets/images/mainicon.jpeg")} style={GlobalStyles.auth_image} />
            <Text className="text-2xl mb-12 text-white">Create an Account</Text>
            <FormInput
                labelValue={email}
                onChangeText={(userEmail: string) => setEmail(userEmail)}
                placeholderText="Email"
                iconType="user"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
            />
            <FormInput
                labelValue={username}
                onChangeText={(userName: string) => setUsername(userName)}
                placeholderText="Username"
                iconType="user"
                autoCapitalize="none"
                autoCorrect={false}
            />
            <FormInput
                labelValue={password}
                onChangeText={(userPassword: string) => setPassword(userPassword)}
                placeholderText="Password"
                iconType="lock"
                secureTextEntry={true}
                autoCapitalize="none"
                autoCorrect={false}
            />

            <FormInput
                labelValue={confirmPassword}
                onChangeText={(userPassword: string) => setConfirmPassword(userPassword)}
                placeholderText="Confirm Password"
                iconType="lock"
                secureTextEntry={true}
            />
            <FormButton
                buttonTitle="Sign Up"
                onPress={async () => {
                    if (submitting) return;
                    if (!email || !username || !password || !confirmPassword) {
                        toastError("Please fill in all fields!");
                        return;
                    }
                    if (password !== confirmPassword) {
                        toastError("Passwords don't match!");
                        return;
                    }
                    setSubmitting(true);
                    try {
                        const { data, error } = await supabase.auth.signUp({
                            email,
                            password,
                            options: { data: { email, username } },
                        });
                        if (error) {
                            toastError(error.message);
                            return;
                        }
                        if (!data.user) {
                            toastError("Something went wrong creating your account, please try again.");
                            return;
                        }
                        // The profile row is created by a database trigger on auth.users (see
                        // supabase/migrations), which also covers sign-ups that need email confirmation.
                        if (!data.session) {
                            toastSuccess("Check your email to confirm your account.");
                            router.replace("/email-login");
                            return;
                        }
                        await refreshUser();
                        toastSuccess("Account created successfully!");
                    } finally {
                        setSubmitting(false);
                    }
                }}
            />
            <Text className="text-secondary6 text-xs text-center px-10 mt-4">
                By signing up, you agree to the{" "}
                <Text className="underline" onPress={() => openLegalLink(TERMS_URL)}>
                    Terms of Service
                </Text>{" "}
                and{" "}
                <Text className="underline" onPress={() => openLegalLink(PRIVACY_POLICY_URL)}>
                    Privacy Policy
                </Text>
                . There's no tolerance for objectionable content or abusive users.
            </Text>
            <TouchableOpacity className="mt-4" onPress={() => router.replace("/email-login")}>
                <Text className="text-lg font-medium text-accent1">Have an account? Sign In</Text>
            </TouchableOpacity>
        </KeyboardAvoidingView>
    );
};

export default SignupScreen;
