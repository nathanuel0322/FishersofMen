import React, { useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { PostAuthor } from "@/components/feed/posts";
import { supabase } from "@/supabase";

// Only reachable from church-details for users in church_admins; the database enforces it too
// (update_church_profile / remove_church_member check the caller is an admin of that church).
export default function ChurchAdmin() {
    const { churchId: churchIdParam } = useLocalSearchParams<{ churchId: string }>();
    const churchId = Number(churchIdParam);
    const { user, churches, setChurches } = useContext(AuthContext);
    const church = churches.find((c) => c.id === churchId);

    const [description, setDescription] = useState(church?.description ?? "");
    const [serviceTimes, setServiceTimes] = useState(church?.service_times ?? "");
    const [website, setWebsite] = useState(church?.website ?? "");
    const [phone, setPhone] = useState(church?.phone ?? "");
    const [saving, setSaving] = useState(false);

    const [members, setMembers] = useState<PostAuthor[]>([]);
    const [adminIds, setAdminIds] = useState<Set<string>>(new Set());
    const [loadingMembers, setLoadingMembers] = useState(true);
    const [removing, setRemoving] = useState<string | null>(null);

    useEffect(() => {
        (async () => {
            const [{ data: memberRows, error }, { data: adminRows }] = await Promise.all([
                supabase.from("users").select("id, username, name, imgurl").eq("church_id", churchId).order("username"),
                supabase.from("church_admins").select("user_id").eq("church_id", churchId),
            ]);
            if (error) {
                console.error("Error loading members:", error);
                toastError("Couldn't load members.");
            }
            setMembers((memberRows ?? []) as PostAuthor[]);
            setAdminIds(new Set((adminRows ?? []).map((row) => row.user_id as string)));
            setLoadingMembers(false);
        })();
    }, [churchId]);

    const save = async () => {
        if (saving) return;
        setSaving(true);
        const { data, error } = await supabase.rpc("update_church_profile", {
            target_church: churchId,
            new_description: description,
            new_website: website,
            new_phone: phone,
            new_service_times: serviceTimes,
        });
        setSaving(false);
        if (error) {
            console.error("Error saving church:", error);
            toastError(error.message || "Couldn't save, please try again.");
            return;
        }
        const updated = data as Church;
        setChurches((prev) => prev.map((c) => (c.id === churchId ? { ...c, ...updated } : c)));
        toastSuccess("Church profile saved!");
    };

    const confirmRemove = (member: PostAuthor) =>
        Alert.alert(
            `Remove ${member.name || member.username || "this member"}?`,
            "They'll no longer see this church's feed. They can join again later.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        setRemoving(member.id);
                        const { error } = await supabase.rpc("remove_church_member", { member: member.id });
                        setRemoving(null);
                        if (error) {
                            toastError(error.message || "Couldn't remove member.");
                            return;
                        }
                        setMembers((prev) => prev.filter((m) => m.id !== member.id));
                    },
                },
            ]
        );

    if (!church)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Manage Church" />
                <Text className="text-white text-xl text-center mt-[30vh]">Church not found.</Text>
            </View>
        );

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage="Manage Church" />
            <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-5" keyboardShouldPersistTaps="handled">
                <Text className="text-white text-2xl">{church.name}</Text>
                <Field label="About" value={description} onChangeText={setDescription} multiline placeholder="Tell visitors about your church" />
                <Field label="Service times" value={serviceTimes} onChangeText={setServiceTimes} multiline placeholder="e.g. Sundays 9am & 11am" />
                <Field label="Website" value={website} onChangeText={setWebsite} placeholder="https://" autoCapitalize="none" keyboardType="url" />
                <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="(555) 555-5555" keyboardType="phone-pad" />
                <TouchableOpacity
                    className="items-center justify-center rounded-2xl py-4"
                    style={{ backgroundColor: colorSet.primary4, opacity: saving ? 0.6 : 1 }}
                    onPress={save}
                    disabled={saving}
                >
                    {saving ? <ActivityIndicator color="white" /> : <Text className="text-white text-lg font-semibold">Save</Text>}
                </TouchableOpacity>

                <Text className="text-white text-xl mt-4">Members ({members.length})</Text>
                {loadingMembers ? (
                    <ActivityIndicator />
                ) : members.length === 0 ? (
                    <Text className="text-secondary6">No members yet.</Text>
                ) : (
                    members.map((member) => (
                        <View key={member.id} className="flex-row items-center gap-3">
                            <TouchableOpacity
                                className="flex-row items-center gap-3 flex-1"
                                onPress={() => router.push({ pathname: "/user/[userId]", params: { userId: member.id } })}
                            >
                                <Avatar uri={member.imgurl} size={40} radius={10} />
                                <Text className="text-white text-base flex-1" numberOfLines={1}>
                                    {member.name || member.username || "Unknown user"}
                                </Text>
                            </TouchableOpacity>
                            {adminIds.has(member.id) ? (
                                <Text className="text-secondary6 text-sm">Admin</Text>
                            ) : removing === member.id ? (
                                <ActivityIndicator color="white" />
                            ) : member.id !== user?.id ? (
                                <TouchableOpacity
                                    className="rounded-xl px-3 py-2"
                                    style={{ backgroundColor: colorSet.neutral11 }}
                                    onPress={() => confirmRemove(member)}
                                >
                                    <Text style={{ color: colorSet.red8 }}>Remove</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    ))
                )}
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
                style={{ backgroundColor: colorSet.neutral11, minHeight: props.multiline ? 90 : undefined }}
                placeholderTextColor="#808080"
                textAlignVertical={props.multiline ? "top" : "center"}
                {...props}
            />
        </View>
    );
}
