import { useContext } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthContext, AuthProvider } from "../components/authentication/AuthProvider";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Platform, StatusBar, View } from "react-native";
import { colorSet, GlobalStyles } from "../components/GlobalStyles";
import Toast, { ErrorToast, InfoToast, SuccessToast } from "react-native-toast-message";
import { Stack } from "expo-router";
import "../global.css";

if (Platform.OS === "web") {
    var { Toaster } = require("react-hot-toast");
}

export default function Layout() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <AuthProvider>
                <SafeAreaView className="w-full h-full bg-primary1">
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
            <View style={GlobalStyles.container}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    return (
        <Stack
            initialRouteName={session ? "(tabs)" : "email-login"}
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colorSet.primary1 } }}
        >
            <Stack.Protected guard={!!session}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="church/[id]/index" />
                <Stack.Screen name="church/[id]/manage" />
                <Stack.Screen name="church/[id]/chat" />
                <Stack.Screen name="church/[id]/claim" options={{ presentation: "modal" }} />
                <Stack.Screen name="user/[id]/index" />
                <Stack.Screen name="user/[id]/connections" />
                <Stack.Screen name="post/[id]" />
                <Stack.Screen name="compose" options={{ presentation: "modal" }} />
                <Stack.Screen name="admin/claims" />
            </Stack.Protected>
            <Stack.Protected guard={!session}>
                <Stack.Screen name="email-login" options={{ headerShown: false }} />
                <Stack.Screen name="email-signup" options={{ headerShown: false }} />
            </Stack.Protected>
        </Stack>
    );
}
