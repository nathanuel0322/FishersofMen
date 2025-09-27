import { useContext, useState } from "react";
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
                labelValue={username}
                onChangeText={(userName: string) => setUsername(userName)}
                placeholderText="Username"
                iconType="user"
                secureTextEntry={false}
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
                    if (email !== "" && username !== "" && password !== "" && confirmPassword !== "") {
                        if (password === confirmPassword) {
                            const res = await supabase.auth.signUp({
                                email,
                                password,
                                options: { data: { email, username } },
                            });
                            if (res.error) toastError(res.error.message);
                            else {
                                // also save to users table in database
                                const { error } = await supabase.from("users").insert({ email, username });
                                if (error) toastError(error.message);
                                else toastSuccess("Account created successfully!");
                            }
                        } else {
                            toastError("Passwords don't match!");
                        }
                    } else {
                        toastError("Please fill in all fields!");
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
