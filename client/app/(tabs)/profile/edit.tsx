import React, { useContext, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";

const BIO_MAX_LENGTH = 160;

export default function EditProfile() {
    const { user, setUser } = useContext(AuthContext);
    const [name, setName] = useState(user?.name ?? "");
    const [username, setUsername] = useState(user?.username ?? "");
    const [bio, setBio] = useState(user?.bio ?? "");
    const [saving, setSaving] = useState(false);

    const save = async () => {
        if (!user || saving) return;
        const updates = { name: name.trim(), username: username.trim(), bio: bio.trim() };
        if (!updates.username) {
            toastError("Username can't be empty.");
            return;
        }
        setSaving(true);
        const { error } = await supabase.from("users").update(updates).eq("id", user.id);
        setSaving(false);
        if (error) {
            console.error("Error updating profile:", error);
            // 23505 = unique_violation, e.g. if usernames are unique
            toastError(error.code === "23505" ? "That username is taken." : "Couldn't save your profile, please try again.");
            return;
        }
        setUser((prev) => (prev ? { ...prev, ...updates } : prev));
        toastSuccess("Profile updated!");
        router.back();
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage="Edit Profile" hideRightButton={true} />
            <ScrollView contentContainerClassName="px-6 pt-6 pb-32 gap-6" keyboardShouldPersistTaps="handled">
                <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" />
                <Field
                    label="Username"
                    value={username}
                    onChangeText={setUsername}
                    placeholder="username"
                    autoCapitalize="none"
                    autoCorrect={false}
                />
                <Field
                    label={`Bio (${bio.length}/${BIO_MAX_LENGTH})`}
                    value={bio}
                    onChangeText={setBio}
                    placeholder="Tell people a little about yourself"
                    multiline
                    maxLength={BIO_MAX_LENGTH}
                />
                <TouchableOpacity
                    className="items-center justify-center rounded-2xl py-4 mt-2"
                    style={{ backgroundColor: colorSet.primary4, opacity: saving ? 0.6 : 1 }}
                    onPress={save}
                    disabled={saving}
                >
                    {saving ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white text-lg font-semibold">Save</Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
    return (
        <View className="gap-2">
            <Text className="text-secondary6 text-sm">{label}</Text>
            <TextInput
                className="rounded-xl px-4 py-3 text-white text-base"
                style={{ backgroundColor: colorSet.neutral11, minHeight: props.multiline ? 100 : undefined }}
                placeholderTextColor="#808080"
                textAlignVertical={props.multiline ? "top" : "center"}
                {...props}
            />
        </View>
    );
}
