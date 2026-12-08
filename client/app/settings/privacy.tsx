import { useContext } from "react";
import { ScrollView, Switch, Text } from "react-native";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { supabase } from "@/supabase";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import SettingsRow from "@/components/settings/SettingsRow";

export default function Privacy() {
    const { user, updateUser } = useContext(AuthContext);
    if (!user) return null;

    const setPrivate = async (value: boolean) => {
        updateUser({ private: value });
        const { error } = await supabase.from("users").update({ private: value }).eq("id", user.id);
        if (error) {
            updateUser({ private: !value });
            toastError("Couldn't update your privacy setting.");
        }
    };

    return (
        <ScrollView className="bg-primary1">
            <SettingsRow
                icon="eye-off-outline"
                label="Private Account"
                trailing={
                    <Switch
                        value={user.private}
                        onValueChange={setPrivate}
                        trackColor={{ false: colorSet.neutral11, true: colorSet.red8 }}
                        thumbColor={colorSet.white}
                        accessibilityLabel="Private account"
                    />
                }
            />
            <Text className="text-secondary6 text-sm px-5 pt-3 leading-5">
                When your account is private, people have to request to follow you and you approve each request. Only
                approved followers can see your bio, follower counts, church and saved churches. Everyone can still see
                your name and photo, including on posts you share in your church's feed.
            </Text>
        </ScrollView>
    );
}
