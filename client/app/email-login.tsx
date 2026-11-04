import { useState } from "react";
import * as Linking from "expo-linking";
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
    const [sendingReset, setSendingReset] = useState(false);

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
                />
            </View>
            <View style={styles.inputView}>
                <FormInput
                    labelValue={password}
                    onChangeText={(userPassword: string) => setPassword(userPassword)}
                    placeholderText="Password"
                    secureTextEntry={true}
                />
            </View>
            <FormButton
                buttonTitle="Sign In"
                onPress={async () => {
                    if (!email || !password) {
                        toastError("Please enter all fields.");
                        return;
                    }
                    const { error } = await supabase.auth.signInWithPassword({ email, password });
                    if (error) {
                        // quickly check to see if email exists in users table
                        const { data: userdata, error: usererror } = await supabase
                            .from("users")
                            .select("email")
                            .eq("email", email);
                        if (usererror) {
                            console.error("Error fetching user data:", usererror);
                            toastError("Error signing in, please try again later.");
                            return;
                        }
                        if (userdata.length !== 0) toastError("Invalid login credentials!");
                        else toastError("No user with that email exists.");
                        return;
                    }
                    console.log("Signed in!");
                    // Proceed with the normal flow
                    // router.replace("/(tabs)");
                }}
            />
            <TouchableOpacity
                style={styles.forgotButton}
                disabled={sendingReset}
                onPress={async () => {
                    if (!email) {
                        toastError("Enter your email above, then tap Forgot Password.");
                        return;
                    }
                    setSendingReset(true);
                    // The link opens app/reset-password.tsx. This URL must be in the Supabase project's
                    // Auth > URL Configuration > Redirect URLs (e.g. fishersofmen://** plus exp://** for Expo Go).
                    const { error } = await supabase.auth.resetPasswordForEmail(email, {
                        redirectTo: Linking.createURL("/reset-password"),
                    });
                    setSendingReset(false);
                    if (error) toastError("Couldn't send the reset email, please try again.");
                    else toastSuccess("Check your email for a reset link.");
                }}
            >
                <Text style={[styles.navButtonText, { color: colorSet.accent1 }]}>Forgot Password?</Text>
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
        height: 45,
        marginBottom: 20,
        alignItems: "center",
    },
    forgotButton: {
        marginTop: 30,
    },
    navButtonText: {
        fontSize: 18,
        fontWeight: "500",
        color: "white",
    },
});
