import { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";

export default function ClaimChurch() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useContext(AuthContext);
    const [roleTitle, setRoleTitle] = useState("");
    const [contactEmail, setContactEmail] = useState(user?.email ?? "");
    const [contactPhone, setContactPhone] = useState("");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const submit = async () => {
        if (!roleTitle.trim()) return toastError("Please tell us your role at the church.");
        if (!/^\S+@\S+\.\S+$/.test(contactEmail.trim())) return toastError("Please enter a valid email.");
        setSubmitting(true);
        const { error } = await supabase.from("church_claims").insert({
            church_id: Number(id),
            role_title: roleTitle.trim(),
            contact_email: contactEmail.trim(),
            contact_phone: contactPhone.trim() || null,
            message: message.trim() || null,
        });
        setSubmitting(false);
        if (error) {
            return toastError(
                error.code === "23505" ? "You already have a request in for this church." : "Couldn't send your request."
            );
        }
        toastSuccess("Request sent! We'll be in touch.");
        router.back();
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScrollView contentContainerClassName="items-center px-6 pt-6 pb-12" keyboardShouldPersistTaps="handled">
                <Text className="text-secondary6 text-center mb-6 leading-5">
                    Church staff can manage their church's listing: photo, service times, an About section, and
                    moderating their feed. We confirm every request with the church before approving it.
                </Text>
                <FormInput
                    labelValue={roleTitle}
                    onChangeText={setRoleTitle}
                    placeholderText="Your role (e.g. Pastor, Office Admin)"
                    maxLength={100}
                />
                <FormInput
                    labelValue={contactEmail}
                    onChangeText={setContactEmail}
                    placeholderText="Contact email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                />
                <Text className="text-secondary6 text-xs text-center -mt-2 mb-4 px-4">
                    Using your church email address (one that matches the church website) speeds up approval.
                </Text>
                <FormInput
                    labelValue={contactPhone}
                    onChangeText={setContactPhone}
                    placeholderText="Phone (optional)"
                    keyboardType="phone-pad"
                    maxLength={40}
                />
                <FormInput
                    labelValue={message}
                    onChangeText={setMessage}
                    placeholderText="Anything that helps us confirm (optional)"
                    multiline
                    maxLength={1000}
                />
                <FormButton buttonTitle="Send Request" onPress={submit} loading={submitting} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
