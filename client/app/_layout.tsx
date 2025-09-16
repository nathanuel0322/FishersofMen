import { useContext } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthContext, AuthProvider } from "../components/authentication/AuthProvider";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Platform, StatusBar, StyleSheet, View } from "react-native";
import { colorSet } from "../components/GlobalStyles";
import Toast, { ErrorToast, InfoToast, SuccessToast } from "react-native-toast-message";
import { Redirect, Slot, Stack } from "expo-router";

if (Platform.OS === "web") {
    var { Toaster } = require("react-hot-toast");
}

export default function Layout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <AuthProvider>
                <SafeAreaView style={styles.safearea}>
                    <Routes />
                    <StatusBar barStyle="light-content" />
                </SafeAreaView>
            </AuthProvider>
            {Platform.OS === "web" ? (
                <Toaster position="top-center" containerClassName="!flex !flex-row !items-center !justify-center" />
            ) : (
                <Toast
                    config={{
                        success: (props) => (
                            <SuccessToast
                                {...props}
                                style={{ borderLeftColor: "#69C779", marginTop: 20 }}
                                contentContainerStyle={{ paddingHorizontal: 15 }}
                                text1Style={{
                                    fontSize: 18,
                                    fontWeight: "400",
                                    fontFamily: "Gilroy-SemiBold",
                                }}
                            />
                        ),
                        error: (props) => (
                            <ErrorToast
                                {...props}
                                style={{ borderLeftColor: "#FE6301", marginTop: 20 }}
                                contentContainerStyle={{ paddingHorizontal: 15 }}
                                text1Style={{
                                    fontSize: 18,
                                    fontWeight: "400",
                                    fontFamily: "Gilroy-SemiBold",
                                }}
                            />
                        ),
                        loading: (props) => (
                            <InfoToast
                                {...props}
                                style={{ borderLeftColor: "#FFD700", marginTop: 20 }}
                                contentContainerStyle={{ paddingHorizontal: 15 }}
                                text1Style={{
                                    fontSize: 18,
                                    fontWeight: "400",
                                    fontFamily: "Gilroy-SemiBold",
                                }}
                                renderLeadingIcon={() => <ActivityIndicator size="small" color={colorSet.primary2} />}
                            />
                        ),
                    }}
                />
            )}
        </GestureHandlerRootView>
    );
}

function Routes() {
    const { loading, session } = useContext(AuthContext);

    if (loading) {
        console.log("Loading session...");
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    // console.log("session in protected routes:", session);
    // Redirect unauthenticated users to /email-login
    if (!session || !session.user) return <Redirect href="/email-login" />;

    // Render app content for authenticated users
    // return <Slot />;

    return (
        <Stack initialRouteName={session ? "(tabs)" : "email-login"}>
            <Stack.Protected guard={!!session}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            </Stack.Protected>
            <Stack.Protected guard={!session}>
                <Stack.Screen name="email-login" options={{ headerShown: false }} />
                <Stack.Screen name="email-signup" options={{ headerShown: false }} />
            </Stack.Protected>
        </Stack>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: colorSet.primary1,
    },
    safearea: {
        width: "100%",
        height: "100%",
        backgroundColor: colorSet.primary1,
    },
});
