import React, { useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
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
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";

// Edit the church's public profile. update_church_profile checks the caller is an admin of it.
export default function ChurchProfileEditor() {
    const { churchId: churchIdParam } = useLocalSearchParams<{ churchId: string }>();
    const churchId = Number(churchIdParam);
    const { churches, setChurches } = useContext(AuthContext);
    const [church, setChurch] = useState<Church | null | undefined>(churches.find((c) => c.id === churchId));

    const [description, setDescription] = useState(church?.description ?? "");
    const [serviceTimes, setServiceTimes] = useState(church?.service_times ?? "");
    const [website, setWebsite] = useState(church?.website ?? "");
    const [phone, setPhone] = useState(church?.phone ?? "");
    const [saving, setSaving] = useState(false);

    // the app's church list may not include this one (e.g. opened by link); churches are public
    useEffect(() => {
        if (church) return;
        (async () => {
            const { data, error } = await supabase.from("churches").select("*").eq("id", churchId).maybeSingle();
            if (error) console.error("Error loading church:", error);
            const loaded = (data as Church | null) ?? null;
            setChurch(loaded);
            if (loaded) {
                setDescription(loaded.description ?? "");
                setServiceTimes(loaded.service_times ?? "");
                setWebsite(loaded.website ?? "");
                setPhone(loaded.phone ?? "");
            }
        })();
    }, [church, churchId]);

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
        router.back();
    };

    if (church === undefined)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Church Profile" />
                <ActivityIndicator size="large" className="mt-[30vh]" />
            </View>
        );

    if (!church)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Church Profile" />
                <Text className="text-white text-xl text-center mt-[30vh]">Church not found.</Text>
            </View>
        );

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader currentPage="Church Profile" />
            <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-5" keyboardShouldPersistTaps="handled">
                <View className="gap-1">
                    <Text className="text-white text-2xl">{church.name}</Text>
                    {church.formatted_address ? (
                        <Text className="text-secondary6 text-sm">{church.formatted_address}</Text>
                    ) : null}
                    <Text className="text-secondary6 text-xs mt-1">
                        The name, address and photo come from the map listing and can't be changed here.
                    </Text>
                </View>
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
