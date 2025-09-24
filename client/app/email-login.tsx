import { useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import FormInput from "../components/FormInput.tsx";
import { colorSet } from "../components/GlobalStyles.ts";
import { supabase } from "../supabase.ts";
import FormButton from "@/components/FormButton.tsx";
import { toastError } from "@/components/GlobalFunctions.ts";

const LoginScreen = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <Image source={require("../assets/images/mainicon.jpeg")} style={styles.image} />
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
            {/* <TouchableOpacity style={styles.forgotButton} onPress={async() => {
        if (email === "") {
          Alert.alert("Please enter your email address.")
        } else {
          const { data, error } = await supabase.auth.resetPasswordForEmail(email)
          if (error) {
            console.log(error)
            Alert.alert("There was an error sending the password reset email.")
          } else {
            console.log(data)
            Alert.alert("Password reset email sent.")
          }
        }
      }}>
        <Text style={[styles.navButtonText, {color: GlobalStyles.colorSet.accent1}]}>Forgot Password?</Text>
      </TouchableOpacity> */}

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
    container: {
        flex: 1,
        backgroundColor: "#0A0B14",
        alignItems: "center",
        justifyContent: "center",
    },
    image: {
        marginBottom: 40,
        width: "50%",
        height: "25%",
        borderRadius: 12,
    },

    inputView: {
        backgroundColor: "#FFFFFF",
        borderRadius: 30,
        width: "70%",
        height: 45,
        marginBottom: 20,
        alignItems: "center",
    },

    text: {
        fontSize: 28,
        marginBottom: 10,
        color: "#051d5f",
    },
    navButton: {
        marginTop: 15,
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
