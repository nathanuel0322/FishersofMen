import { useContext, useState } from "react";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { colorSet, GlobalStyles } from "@/components/GlobalStyles";

const SignupScreen = () => {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const { setUser } = useContext(AuthContext);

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
                        if (!data.session) {
                            // Email confirmation is on: there's no session yet, so the profile row can't be
                            // written from the client. It needs to be created server-side (e.g. a trigger on auth.users).
                            toastSuccess("Check your email to confirm your account.");
                            router.replace("/email-login");
                            return;
                        }
                        // Profile row must use the auth user's id: AuthProvider looks users up by id.
                        const { data: profile, error: insertError } = await supabase
                            .from("users")
                            .insert({ id: data.user.id, email, username })
                            .select()
                            .single();
                        if (insertError) {
                            toastError(insertError.message);
                            return;
                        }
                        // The auth listener already ran before this row existed, so merge it in now.
                        setUser((prev) => (prev ? { ...prev, ...profile } : prev));
                        toastSuccess("Account created successfully!");
                    } finally {
                        setSubmitting(false);
                    }
                }}
            />
            <TouchableOpacity className="mt-4" onPress={() => router.replace("/email-login")}>
                <Text className="text-lg font-medium text-accent1">Have an account? Sign In</Text>
            </TouchableOpacity>
        </KeyboardAvoidingView>
    );
};

export default SignupScreen;
