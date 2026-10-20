import { useContext, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { router, useNavigation } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { errorMessage, hideNavBar, showNavBar, toastError, toastSuccess } from "@/components/GlobalFunctions";
import { USERNAME_PATTERN, isUsernameTaken, updateProfile } from "@/components/data/profiles";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import Field from "@/components/ui/Field";
import Button from "@/components/ui/Button";

export default function EditProfile() {
    const { user, refreshUser } = useContext(AuthContext);
    const navigation = useNavigation();
    const { width } = useWindowDimensions();
    const [name, setName] = useState(user?.name ?? "");
    const [username, setUsername] = useState(user?.username ?? "");
    const [bio, setBio] = useState(user?.bio ?? "");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        hideNavBar(navigation);
        return () => showNavBar(navigation, width);
    }, [navigation]);

    const save = async () => {
        if (!user) return;
        const cleanUsername = username.trim();
        if (!USERNAME_PATTERN.test(cleanUsername)) {
            toastError("Usernames are 3–24 letters, numbers, periods or underscores");
            return;
        }
        setSaving(true);
        try {
            if (cleanUsername.toLowerCase() !== (user.username ?? "").toLowerCase()) {
                if (await isUsernameTaken(cleanUsername, user.id)) {
                    toastError("That username is taken");
                    return;
                }
            }
            await updateProfile(user.id, {
                name: name.trim() || null,
                username: cleanUsername,
                bio: bio.trim() || null,
            });
            await refreshUser();
            toastSuccess("Profile updated");
            router.back();
        } catch (e) {
            const msg = errorMessage(e);
            toastError(msg.includes("users_username_lower_key") ? "That username is taken" : msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage="Edit Profile" hideRightButton={true} />
            <ScrollView contentContainerStyle={{ padding: 20, maxWidth: 600, width: "100%", alignSelf: "center" }}>
                <Field label="Name" placeholder="Your name" value={name} onChangeText={setName} maxLength={60} />
                <Field
                    label="Username"
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={24}
                    hint="Friends can find you by your name or username."
                />
                <Field
                    label="Bio"
                    placeholder="A little about you"
                    value={bio}
                    onChangeText={setBio}
                    multiline
                    maxLength={300}
                    hint={`${bio.length}/300`}
                />
                <View className="mt-2">
                    <Button title="Save" onPress={save} loading={saving} />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
