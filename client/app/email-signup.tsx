import { useContext, useState } from "react";
import { Text, TouchableOpacity, Image, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import FormInput from "../components/FormInput.jsx";
import FormButton from "../components/global/FormButton.jsx";
import { toastError, toastSuccess } from "../components/GlobalFunctions.js";
import { AuthContext } from "../components/authentication/AuthProvider.js";
import { supabase } from "../supabase.js";
import { colorSet } from "../components/GlobalStyles.js";

const SignupScreen = ({ navigation }) => {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <Image source={require("../assets/images/mainicon.jpeg")} style={styles.image} />
            <Text style={styles.text}>Create an Account</Text>

            <FormInput
                labelValue={email}
                onChangeText={(userEmail) => setEmail(userEmail)}
                placeholderText="Email"
                iconType="user"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
            />
            <FormInput
                labelValue={username}
                onChangeText={(userName) => setUsername(userName)}
                placeholderText="Username"
                iconType="user"
                autoCapitalize="none"
                autoCorrect={false}
            />
            <FormInput
                labelValue={password}
                onChangeText={(userPassword) => setPassword(userPassword)}
                placeholderText="Password"
                iconType="lock"
                secureTextEntry={true}
            />

            <FormInput
                labelValue={confirmPassword}
                onChangeText={(userPassword) => setConfirmPassword(userPassword)}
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
            <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Login")}>
                <Text style={styles.navButtonText}>Have an account? Sign In</Text>
            </TouchableOpacity>
        </KeyboardAvoidingView>
    );
};

export default SignupScreen;

const styles = StyleSheet.create({
    container: {
        marginTop: -75,
        flex: 1,
        backgroundColor: colorSet.primary1,
        alignItems: "center",
        justifyContent: "center",
    },
    text: {
        fontSize: 28,
        marginBottom: 50,
        color: colorSet.white,
    },
    navButton: {
        marginTop: 15,
    },
    navButtonText: {
        fontSize: 18,
        fontWeight: "500",
        color: colorSet.accent1,
    },
    textPrivate: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginVertical: 35,
        justifyContent: "center",
    },
    color_textPrivate: {
        fontSize: 13,
        fontWeight: "400",
        color: "grey",
    },
    image: {
        marginBottom: 40,
        width: "50%",
        height: "25%",
        borderRadius: 12,
    },
});
