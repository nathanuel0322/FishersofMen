import { useContext, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { supabase } from "@/supabase";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import SettingsRow from "@/components/settings/SettingsRow";

export default function Account() {
    const { user, logout } = useContext(AuthContext);
    const [deleting, setDeleting] = useState(false);
    if (!user) return null;

    const deleteAccount = async () => {
        setDeleting(true);
        // Photos live in storage, which the database cascade can't reach, so remove them first.
        const { data: files } = await supabase.storage.from("avatars").list(user.id);
        if (files?.length) await supabase.storage.from("avatars").remove(files.map((file) => `${user.id}/${file.name}`));
        const { error } = await supabase.rpc("delete_account");
        if (error) {
            setDeleting(false);
            return toastError("Couldn't delete your account. Please try again.");
        }
        await logout();
        toastSuccess("Your account has been deleted.");
    };

    const confirmDelete = () =>
        Alert.alert(
            "Delete your account?",
            "This permanently deletes your profile, photos, posts, comments, likes and follows. It can't be undone.",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Delete Account", style: "destructive", onPress: deleteAccount },
            ]
        );

    return (
        <ScrollView className="bg-primary1">
            <View className="px-5 py-4 border-b border-neutral11">
                <Text className="text-secondary6 text-sm">Email</Text>
                <Text className="text-white text-base mt-1">{user.email}</Text>
            </View>
            <SettingsRow icon="key-outline" label="Change Password" onPress={() => router.push("/reset-password")} />
            <SettingsRow
                icon="trash-outline"
                label="Delete Account"
                destructive
                onPress={confirmDelete}
                trailing={deleting ? <ActivityIndicator color={colorSet.red7} /> : null}
            />
        </ScrollView>
    );
}
