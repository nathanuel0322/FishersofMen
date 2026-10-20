import { useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import FormInput from "../components/FormInput.tsx";
import { colorSet, GlobalStyles } from "../components/GlobalStyles.ts";
import { supabase } from "../supabase.ts";
import FormButton from "@/components/FormButton.tsx";
import { toastError, toastSuccess } from "@/components/GlobalFunctions.ts";

const LoginScreen = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const signIn = async () => {
        if (!email || !password) {
            toastError("Please enter all fields.");
            return;
        }
        setSubmitting(true);
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        setSubmitting(false);
        // Deliberately vague so the form doesn't reveal which emails have accounts.
        if (error)
            toastError(
                error.message === "Email not confirmed"
                    ? "Please confirm your email first"
                    : "Invalid email or password"
            );
    };

    const resetPassword = async () => {
        if (!email.trim()) {
            toastError("Enter your email address first");
            return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (error) toastError("There was an error sending the password reset email.");
        else toastSuccess("If that email has an account, a reset link is on its way");
    };

    return (
        <KeyboardAvoidingView style={GlobalStyles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <Image source={require("../assets/images/mainicon.jpeg")} style={GlobalStyles.auth_image} />
            <View style={styles.inputView}>
                <FormInput
                    labelValue={email}
                    onChangeText={(userEmail: string) => setEmail(userEmail)}
                    placeholderText="Email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                />
            </View>
            <View style={styles.inputView}>
                <FormInput
                    labelValue={password}
                    onChangeText={(userPassword: string) => setPassword(userPassword)}
                    placeholderText="Password"
                    secureTextEntry={true}
                    autoComplete="current-password"
                    onSubmitEditing={signIn}
                />
            </View>
            <FormButton buttonTitle={submitting ? "Signing in..." : "Sign In"} disabled={submitting} onPress={signIn} />
            <TouchableOpacity style={styles.forgotButton} onPress={resetPassword}>
                <Text style={[styles.navButtonText, { color: colorSet.secondary6, fontSize: 16 }]}>
                    Forgot Password?
                </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.forgotButton} onPress={() => router.replace("/email-signup")}>
                <Text style={[styles.navButtonText, { color: colorSet.accent1 }]}>
                    Don't have an account? Create here
                </Text>
            </TouchableOpacity>
        </KeyboardAvoidingView>
    );
};

export default LoginScreen;

const styles = StyleSheet.create({
    inputView: {
        backgroundColor: "#FFFFFF",
        borderRadius: 30,
        width: "70%",
        maxWidth: 360,
        height: 45,
        marginBottom: 20,
        alignItems: "center",
    },
    forgotButton: {
        marginTop: 24,
    },
    navButtonText: {
        fontSize: 18,
        fontWeight: "500",
        color: "white",
    },
});
