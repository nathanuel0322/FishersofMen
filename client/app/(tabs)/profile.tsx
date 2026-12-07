import { useContext, useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useIsFocused, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { pickImage, toastError, uploadImage } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";
import { countFollowRequests } from "@/components/people/people";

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

    const focused = useIsFocused();
    const [requestCount, setRequestCount] = useState(0);

    useEffect(() => {
        if (!user || !focused) return;
        countFollowRequests(user.id)
            .then(setRequestCount)
            .catch((error) => console.warn(error));
    }, [user?.id, focused]);

    useEffect(() => {
        navigation.setOptions({
            title: user ? `@${user.username}` : "Profile",
            headerRight: () => (
                <View className="flex-row items-center gap-5" style={{ marginRight: 16 }}>
                    <TouchableOpacity onPress={() => router.push("/people")} accessibilityLabel="Find people" hitSlop={12}>
                        <Ionicons name="search-outline" size={24} color={colorSet.white} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => router.push("/settings")} accessibilityLabel="Settings" hitSlop={12}>
                        <Ionicons name="settings-outline" size={24} color={colorSet.white} />
                    </TouchableOpacity>
                </View>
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
                <TouchableOpacity
                    onPress={() => router.push("/follow-requests")}
                    accessibilityRole="button"
                    className="flex-row items-center justify-center gap-2 mt-4"
                >
                    <Ionicons name="person-add-outline" size={18} color={colorSet.secondary6} />
                    <Text className="text-secondary6 text-sm">
                        {requestCount > 0 ? `Follow requests (${requestCount})` : "Follow requests"}
                    </Text>
                </TouchableOpacity>
            </ProfileHeader>
            <ProfileChurches profile={user} emptyHint="Find your church on the map and save the ones you love." />
        </ScrollView>
    );
}
