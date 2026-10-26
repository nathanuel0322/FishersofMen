import { useContext, useEffect, useState } from "react";
import { ScrollView, TouchableOpacity } from "react-native";
import { router, useIsFocused, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { pickImage, toastError, uploadImage } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";

type ProfileImageKind = "avatar" | "cover";
import { colorSet } from "@/components/GlobalStyles";
import FormButton from "@/components/FormButton";
import ProfileHeader, { ProfileChurches, useFollowCounts } from "@/components/profile/ProfileHeader";

export default function ProfileMain() {
    const { user, updateUser } = useContext(AuthContext);
    const navigation = useNavigation();
    const [uploading, setUploading] = useState<ProfileImageKind | null>(null);
    // Refetch on focus so follows made on other profiles are counted.
    const counts = useFollowCounts(user?.id ?? "", useIsFocused());

    useEffect(() => {
        navigation.setOptions({
            title: user ? `@${user.username}` : "Profile",
            headerRight: () => (
                <TouchableOpacity
                    onPress={() => router.push("/settings")}
                    accessibilityLabel="Settings"
                    hitSlop={12}
                    style={{ marginRight: 16 }}
                >
                    <Ionicons name="settings-outline" size={24} color={colorSet.white} />
                </TouchableOpacity>
            ),
        });
    }, [user?.username]);

    if (!user) return null;

    const upload = async (kind: ProfileImageKind) => {
        const photo = await pickImage(kind === "avatar" ? [1, 1] : [3, 1]);
        if (!photo) return;
        try {
            setUploading(kind);
            const url = await uploadImage("avatars", `${user.id}/${kind}.jpg`, photo);
            const changes = kind === "avatar" ? { imgurl: url } : { coverurl: url };
            const { error } = await supabase.from("users").update(changes).eq("id", user.id);
            if (error) throw error;
            updateUser(changes);
        } catch (error) {
            console.warn(error);
            toastError("Upload failed. Please try again.");
        } finally {
            setUploading(null);
        }
    };

    return (
        <ScrollView className="bg-primary1" contentContainerClassName="pb-12">
            <ProfileHeader
                profile={user}
                counts={counts}
                uploading={uploading}
                onAvatarPress={() => upload("avatar")}
                onCoverPress={() => upload("cover")}
            >
                <FormButton
                    buttonTitle="Edit Profile"
                    style={{ backgroundColor: colorSet.neutral11 }}
                    onPress={() => router.push("/edit-profile")}
                />
            </ProfileHeader>
            <ProfileChurches profile={user} emptyHint="Find your church on the map and save the ones you love." />
        </ScrollView>
    );
}
