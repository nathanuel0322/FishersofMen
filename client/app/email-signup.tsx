import { useState } from "react";
import { Text, TouchableOpacity, Image, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { GlobalStyles } from "@/components/GlobalStyles";
import { USERNAME_PATTERN, isUsernameTaken } from "@/components/data/profiles";

const SignupScreen = () => {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const signUp = async () => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanUsername = username.trim();
        if (!cleanEmail || !cleanUsername || !password || !confirmPassword) {
            toastError("Please fill in all fields!");
            return;
        }
        if (!USERNAME_PATTERN.test(cleanUsername)) {
            toastError("Usernames are 3–24 letters, numbers, periods or underscores");
            return;
        }
        if (password.length < 6) {
            toastError("Passwords need at least 6 characters");
            return;
        }
        if (password !== confirmPassword) {
            toastError("Passwords don't match!");
            return;
        }

        setSubmitting(true);
        try {
            if (await isUsernameTaken(cleanUsername)) {
                toastError("That username is taken");
                return;
            }
            // The on_auth_user_created trigger creates the users row from this metadata.
            const res = await supabase.auth.signUp({
                email: cleanEmail,
                password,
                options: { data: { email: cleanEmail, username: cleanUsername } },
            });
            if (res.error) {
                toastError(res.error.message);
                return;
            }
            if (res.data.session && res.data.user) {
                // Safety net in case the database trigger isn't installed yet.
                const { error } = await supabase
                    .from("users")
                    .upsert(
                        { id: res.data.user.id, email: cleanEmail, username: cleanUsername },
                        { onConflict: "id", ignoreDuplicates: true }
                    );
                if (error) console.error("Error creating user profile:", error);
                toastSuccess("Account created successfully!");
            } else {
                // Email confirmation is turned on in Supabase.
                toastSuccess("Check your email to confirm your account");
                router.replace("/email-login");
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <KeyboardAvoidingView style={GlobalStyles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <ScrollView
                contentContainerStyle={{
                    flexGrow: 1,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 40,
                }}
                keyboardShouldPersistTaps="handled"
                style={{ width: "100%" }}
            >
                <Image
                    source={require("../assets/images/mainicon.jpeg")}
                    style={[GlobalStyles.auth_image, { height: 160, width: 160, marginBottom: 24 }]}
                />
                <Text className="text-2xl mb-8 text-white">Create an Account</Text>
                <FormInput
                    labelValue={email}
                    onChangeText={(userEmail: string) => setEmail(userEmail)}
                    placeholderText="Email"
                    iconType="user"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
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
                    autoComplete="new-password"
                />
                <FormInput
                    labelValue={confirmPassword}
                    onChangeText={(userPassword: string) => setConfirmPassword(userPassword)}
                    placeholderText="Confirm Password"
                    iconType="lock"
                    secureTextEntry={true}
                    autoComplete="new-password"
                    onSubmitEditing={signUp}
                />
                <FormButton
                    buttonTitle={submitting ? "Creating account..." : "Sign Up"}
                    disabled={submitting}
                    onPress={signUp}
                />
                <TouchableOpacity className="mt-6" onPress={() => router.replace("/email-login")}>
                    <Text className="text-lg font-medium text-accent1">Have an account? Sign In</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

export default SignupScreen;
