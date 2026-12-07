import "../global.css";
import { useContext } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ActivityIndicator, StatusBar, View } from "react-native";
import Toast, { ErrorToast, InfoToast, SuccessToast } from "react-native-toast-message";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { AuthContext, AuthProvider } from "../components/authentication/AuthProvider";
import { colorSet, GlobalStyles } from "../components/GlobalStyles";

const theme = {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, background: colorSet.primary1, card: colorSet.primary1, primary: colorSet.primary4 },
};

const toastText = { fontSize: 16, fontWeight: "500" as const };

export default function Layout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider value={theme}>
                <AuthProvider>
                    <Routes />
                    <StatusBar barStyle="light-content" />
                </AuthProvider>
            </ThemeProvider>
            <Toast
                config={{
                    success: (props) => (
                        <SuccessToast {...props} style={{ borderLeftColor: "#69C779" }} text1Style={toastText} />
                    ),
                    error: (props) => (
                        <ErrorToast
                            {...props}
                            style={{ borderLeftColor: "#FE6301" }}
                            text1Style={toastText}
                            text1NumberOfLines={3}
                        />
                    ),
                    info: (props) => <InfoToast {...props} style={{ borderLeftColor: "#FFD700" }} text1Style={toastText} />,
                }}
            />
        </GestureHandlerRootView>
    );
}

function Routes() {
    const { loading, user } = useContext(AuthContext);

    if (loading) {
        return (
            <View style={GlobalStyles.container}>
                <ActivityIndicator size="large" color={colorSet.white} />
            </View>
        );
    }

    return (
        <Stack
            screenOptions={{
                headerStyle: { backgroundColor: colorSet.primary1 },
                headerTintColor: colorSet.white,
                headerShadowVisible: false,
                headerBackButtonDisplayMode: "minimal",
                contentStyle: { backgroundColor: colorSet.primary1 },
            }}
        >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Protected guard={!!user}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="church/[id]/index" options={{ title: "" }} />
                <Stack.Screen name="church/[id]/claim" options={{ title: "Claim Church", presentation: "modal" }} />
                <Stack.Screen name="church/[id]/manage" options={{ title: "Manage Church" }} />
                <Stack.Screen name="user/[id]" options={{ title: "" }} />
                <Stack.Screen name="connections/[id]" options={{ title: "Connections" }} />
                <Stack.Screen name="people" options={{ title: "People" }} />
                <Stack.Screen name="follow-requests" options={{ title: "Follow Requests" }} />
                <Stack.Screen name="post/[id]" options={{ title: "Post" }} />
                <Stack.Screen name="new-post" options={{ title: "New Post", presentation: "modal" }} />
                <Stack.Screen name="edit-profile" options={{ title: "Edit Profile", presentation: "modal" }} />
                <Stack.Screen name="settings/index" options={{ title: "Settings" }} />
                <Stack.Screen name="settings/privacy" options={{ title: "Privacy" }} />
                <Stack.Screen name="settings/blocked" options={{ title: "Blocked Accounts" }} />
                <Stack.Screen name="settings/account" options={{ title: "Account" }} />
            </Stack.Protected>
            <Stack.Protected guard={!user}>
                <Stack.Screen name="email-login" options={{ headerShown: false }} />
                <Stack.Screen name="email-signup" options={{ headerShown: false }} />
                <Stack.Screen name="forgot-password" options={{ title: "Reset Password" }} />
            </Stack.Protected>
            {/* Reached from the password reset email, signed in or not. */}
            <Stack.Screen name="reset-password" options={{ title: "New Password" }} />
            <Stack.Screen name="legal" options={{ title: "Terms & Privacy" }} />
        </Stack>
    );
}
