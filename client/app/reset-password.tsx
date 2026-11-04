import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Text, TouchableOpacity, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { colorSet } from "@/components/GlobalStyles";

// Opened from the password-reset email (see "Forgot Password?" on the login screen).
// Supabase appends the recovery session to the redirect URL: as a #fragment with the default
// implicit flow, or as ?code= with the PKCE flow. Both are handled.
export default function ResetPassword() {
    const url = Linking.useURL();
    const { session } = useContext(AuthContext);
    const [status, setStatus] = useState<"checking" | "ready" | "error">("checking");
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        if (!url) return;
        (async () => {
            const [beforeHash, fragment = ""] = url.split("#");
            const query = beforeHash.split("?")[1] ?? "";
            const params = new URLSearchParams(`${query}&${fragment}`);

            const linkError = params.get("error_description");
            if (linkError) {
                fail(linkError.replace(/\+/g, " "));
                return;
            }

            const accessToken = params.get("access_token");
            const refreshToken = params.get("refresh_token");
            const code = params.get("code");
            if (accessToken && refreshToken) {
                const { error } = await supabase.auth.setSession({
                    access_token: accessToken,
                    refresh_token: refreshToken,
                });
                if (error) return fail(error.message);
            } else if (code) {
                const { error } = await supabase.auth.exchangeCodeForSession(code);
                if (error) return fail(error.message);
            } else if (!session) {
                return fail("This reset link is invalid or has expired.");
            }
            setStatus("ready");
        })();
        // only re-run for a new link, not when the session it creates comes back through context
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [url]);

    function fail(message: string) {
        console.error("Password reset link error:", message);
        setErrorMessage(message);
        setStatus("error");
    }

    return (
        <KeyboardAvoidingView
            className="flex-1 justify-center px-8 gap-6"
            style={{ backgroundColor: colorSet.primary1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <Text className="text-white text-2xl text-center">Reset Password</Text>
            {status === "checking" && <ActivityIndicator size="large" />}
            {status === "error" && (
                <View className="gap-6 items-center">
                    <Text className="text-secondary6 text-center text-base">{errorMessage}</Text>
                    <TouchableOpacity onPress={() => router.replace(session ? "/(tabs)/maps" : "/email-login")}>
                        <Text className="text-accent1 text-lg font-medium">Back to the app</Text>
                    </TouchableOpacity>
                </View>
            )}
            {status === "ready" && (
                <ChangePasswordForm submitLabel="Set New Password" onSuccess={() => router.replace("/(tabs)/maps")} />
            )}
        </KeyboardAvoidingView>
    );
}
