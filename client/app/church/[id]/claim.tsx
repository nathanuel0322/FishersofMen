import { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { errorMessage, toastError, toastSuccess } from "@/components/GlobalFunctions";
import { submitClaim } from "@/components/data/churches";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Field from "@/components/ui/Field";
import Button from "@/components/ui/Button";

// Church leaders ask to manage a listing; a platform admin approves it (see admin/claims).
export default function ClaimChurch() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user, churches } = useContext(AuthContext);
    const church = churches.find((c) => c.id === Number(id));
    const [roleTitle, setRoleTitle] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async () => {
        if (!user || !church) return;
        if (!roleTitle.trim()) {
            toastError("Please tell us your role at the church");
            return;
        }
        setSaving(true);
        try {
            await submitClaim(church.id, user.id, roleTitle.trim(), message.trim());
            toastSuccess("Request sent! We'll review it soon.");
            router.back();
        } catch (e) {
            const msg = errorMessage(e);
            toastError(msg.includes("duplicate") ? "You already have a request pending for this church" : msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScreenHeader title="Claim church" />
            <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 600, width: "100%", alignSelf: "center" }}>
                <Text className="text-white text-2xl font-bold mb-2">{church?.name ?? "This church"}</Text>
                <Text className="text-secondary6 text-base mb-6">
                    Church leaders can edit the church's profile, approve members, post announcements and schedule
                    events. Tell us a little about your role so we can verify you.
                </Text>
                <Field
                    label="Your role"
                    placeholder="e.g. Senior Pastor, Office Administrator"
                    value={roleTitle}
                    onChangeText={setRoleTitle}
                    maxLength={80}
                />
                <Field
                    label="How can we verify you? (optional)"
                    placeholder="A church email address, phone number, or anything that helps"
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    maxLength={500}
                />
                <View className="mt-2">
                    <Button title="Send request" onPress={submit} loading={saving} />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
