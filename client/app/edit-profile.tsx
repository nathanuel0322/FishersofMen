import { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { toastError, toastSuccess, USERNAME_PATTERN } from "@/components/GlobalFunctions";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";

export default function EditProfile() {
    const { user, updateUser } = useContext(AuthContext);
    const [name, setName] = useState(user?.name ?? "");
    const [username, setUsername] = useState(user?.username ?? "");
    const [bio, setBio] = useState(user?.bio ?? "");
    const [saving, setSaving] = useState(false);

    if (!user) return null;

    const save = async () => {
        const changes = { name: name.trim() || null, username: username.trim().toLowerCase(), bio: bio.trim() || null };
        if (!USERNAME_PATTERN.test(changes.username))
            return toastError("Usernames are 3–30 characters: letters, numbers, periods and underscores.");
        setSaving(true);
        const { error } = await supabase.from("users").update(changes).eq("id", user.id);
        setSaving(false);
        if (error) return toastError(error.code === "23505" ? "That username is taken." : "Couldn't save your profile.");
        updateUser(changes);
        toastSuccess("Profile saved.");
        router.back();
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScrollView contentContainerClassName="items-center px-6 pt-6 pb-12" keyboardShouldPersistTaps="handled">
                <Text className="text-secondary6 self-start mb-1 ml-2">Name</Text>
                <FormInput labelValue={name} onChangeText={setName} placeholderText="Your name" maxLength={50} />
                <Text className="text-secondary6 self-start mb-1 ml-2">Username</Text>
                <FormInput
                    labelValue={username}
                    onChangeText={setUsername}
                    placeholderText="username"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={30}
                />
                <Text className="text-secondary6 self-start mb-1 ml-2">Bio</Text>
                <FormInput labelValue={bio} onChangeText={setBio} placeholderText="A little about you" multiline maxLength={300} />
                <FormButton buttonTitle="Save" onPress={save} loading={saving} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
