import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/supabase";
import { AuthContext, Church } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { pickImage, toastError, toastSuccess, uploadImage } from "@/components/GlobalFunctions";
import { ChurchThumbnail } from "@/components/maps/ChurchCard";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";
import Avatar from "@/components/Avatar";
import { Author } from "@/components/feed/posts";

type EditableField = "name" | "formatted_address" | "website" | "phone" | "service_times" | "about";

interface FeedReport {
    id: number;
    created_at: string;
    reason: string;
    post: { id: number; title: string; body: string; church_id: number } | null;
    comment: { id: number; content: string; post: { church_id: number } | null } | null;
    reported: { username: string } | null;
}

interface ChurchAdmin {
    role: "owner" | "admin";
    admin: Author;
}

export default function ManageChurch() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { user } = useContext(AuthContext);
    const [church, setChurch] = useState<Church | null>(null);
    const [form, setForm] = useState<Record<EditableField, string>>({
        name: "",
        formatted_address: "",
        website: "",
        phone: "",
        service_times: "",
        about: "",
    });
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [reports, setReports] = useState<FeedReport[]>([]);
    const [admins, setAdmins] = useState<ChurchAdmin[]>([]);

    const loadReports = useCallback(async () => {
        const { data, error } = await supabase
            .from("reports")
            .select(
                `id, created_at, reason,
                 post:posts(id, title, body, church_id),
                 comment:comments(id, content, post:posts(church_id)),
                 reported:public_profiles!reports_reported_user_id_fkey(username)`
            )
            .order("created_at", { ascending: false });
        if (error) return toastError("Couldn't load reports.");
        // Admins of several churches see all their reports; keep this church's.
        setReports(
            (data as unknown as FeedReport[]).filter(
                (report) => (report.post?.church_id ?? report.comment?.post?.church_id) === churchId
            )
        );
    }, [churchId]);

    useEffect(() => {
        supabase
            .from("churches")
            .select("*")
            .eq("id", churchId)
            .single()
            .then(({ data }) => {
                if (!data) return;
                const loaded = data as Church;
                setChurch(loaded);
                setForm({
                    name: loaded.name,
                    formatted_address: loaded.formatted_address ?? "",
                    website: loaded.website ?? "",
                    phone: loaded.phone ?? "",
                    service_times: loaded.service_times ?? "",
                    about: loaded.about ?? "",
                });
            });
        supabase
            .from("church_admins")
            .select("role, admin:public_profiles!church_admins_user_id_fkey(id, username, name, imgurl)")
            .eq("church_id", churchId)
            .order("created_at")
            .then(({ data }) => data && setAdmins(data as unknown as ChurchAdmin[]));
        loadReports();
    }, [churchId, loadReports]);

    if (!user) return null;
    if (!user.admin_church_ids.includes(churchId)) return <Redirect href={`/church/${churchId}`} />;

    const field = (key: EditableField) => ({
        labelValue: form[key],
        onChangeText: (value: string) => setForm((current) => ({ ...current, [key]: value })),
    });

    const save = async () => {
        if (!form.name.trim()) return toastError("Your church needs a name.");
        setSaving(true);
        const changes = Object.fromEntries(
            Object.entries(form).map(([key, value]) => [key, value.trim() || null])
        ) as Partial<Church>;
        const { error } = await supabase.from("churches").update(changes).eq("id", churchId);
        setSaving(false);
        if (error) return toastError("Couldn't save your changes.");
        toastSuccess("Church updated.");
        router.back();
    };

    const changePhoto = async () => {
        const photo = await pickImage([1, 1]);
        if (!photo) return;
        try {
            setUploading(true);
            const url = await uploadImage("church-photos", `${churchId}/photo.jpg`, photo);
            const { error } = await supabase.from("churches").update({ photo_url: url }).eq("id", churchId);
            if (error) throw error;
            setChurch((current) => (current ? { ...current, photo_url: url } : current));
        } catch (error) {
            console.warn(error);
            toastError("Upload failed. Please try again.");
        } finally {
            setUploading(false);
        }
    };

    const removeReported = (report: FeedReport) => {
        const isPost = !!report.post;
        Alert.alert(isPost ? "Remove this post?" : "Remove this comment?", "This can't be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Remove",
                style: "destructive",
                onPress: async () => {
                    // Removing the content also clears every report about it.
                    const { error } = isPost
                        ? await supabase.from("posts").delete().eq("id", report.post!.id)
                        : await supabase.from("comments").delete().eq("id", report.comment!.id);
                    if (error) return toastError("Couldn't remove it.");
                    toastSuccess(isPost ? "Post removed." : "Comment removed.");
                    loadReports();
                },
            },
        ]);
    };

    const dismiss = async (report: FeedReport) => {
        const { error } = await supabase.from("reports").delete().eq("id", report.id);
        if (error) return toastError("Couldn't dismiss the report.");
        setReports((current) => current.filter((r) => r.id !== report.id));
    };

    if (!church)
        return (
            <View className="flex-1 items-center justify-center bg-primary1">
                <ActivityIndicator size="large" color={colorSet.white} />
            </View>
        );

    return (
        <ScrollView
            className="flex-1 bg-primary1"
            contentContainerClassName="px-6 pt-4 pb-16"
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
        >
                <SectionTitle>Reports in your feed</SectionTitle>
                {reports.length === 0 ? (
                    <Text className="text-secondary6 mb-2">Nothing to review. 🙏</Text>
                ) : (
                    reports.map((report) => (
                        <View key={report.id} className="rounded-2xl bg-neutral11 p-4 mb-3 gap-2">
                            <Text className="text-secondary6 text-xs">
                                {report.reason} · {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })} ·
                                @{report.reported?.username ?? "unknown"}
                            </Text>
                            {report.post ? (
                                <Pressable
                                    onPress={() => router.push({ pathname: "/post/[id]", params: { id: report.post!.id } })}
                                >
                                    <Text className="text-white font-semibold">{report.post.title}</Text>
                                    {!!report.post.body && (
                                        <Text className="text-neutral5" numberOfLines={3}>
                                            {report.post.body}
                                        </Text>
                                    )}
                                </Pressable>
                            ) : (
                                <Text className="text-neutral5">“{report.comment?.content}”</Text>
                            )}
                            <View className="flex-row gap-3 mt-1">
                                <SmallButton label="Remove" destructive onPress={() => removeReported(report)} />
                                <SmallButton label="Dismiss" onPress={() => dismiss(report)} />
                            </View>
                        </View>
                    ))
                )}

                <SectionTitle>Church details</SectionTitle>
                <Pressable onPress={changePhoto} className="self-center mb-4 items-center gap-2" accessibilityLabel="Change church photo">
                    {uploading ? (
                        <View className="w-28 h-28 items-center justify-center rounded-xl bg-neutral11">
                            <ActivityIndicator color={colorSet.white} />
                        </View>
                    ) : (
                        <ChurchThumbnail church={church} size={112} />
                    )}
                    <Text className="text-accent1">Change photo</Text>
                </Pressable>
                <View className="items-center">
                    <Label>Name</Label>
                    <FormInput {...field("name")} placeholderText="Church name" maxLength={120} />
                    <Label>Address</Label>
                    <FormInput {...field("formatted_address")} placeholderText="Street, city, state ZIP" />
                    <Label>Service times</Label>
                    <FormInput {...field("service_times")} placeholderText="e.g. Sundays 9am & 11am" maxLength={300} />
                    <Label>About</Label>
                    <FormInput
                        {...field("about")}
                        placeholderText="Tell people what to expect"
                        multiline
                        maxLength={1000}
                    />
                    <Label>Website</Label>
                    <FormInput
                        {...field("website")}
                        placeholderText="https://"
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="url"
                    />
                    <Label>Phone</Label>
                    <FormInput {...field("phone")} placeholderText="Church phone" keyboardType="phone-pad" />
                    <FormButton buttonTitle="Save Details" onPress={save} loading={saving} />
                </View>

                <SectionTitle>Admins</SectionTitle>
                {admins.map(({ role, admin }) => (
                    <View key={admin.id} className="flex-row items-center gap-3 py-2">
                        <Avatar uri={admin.imgurl} size={36} />
                        <View className="flex-1">
                            <Text className="text-white">{admin.name || `@${admin.username}`}</Text>
                            <Text className="text-secondary6 text-xs capitalize">{role}</Text>
                        </View>
                    </View>
                ))}
        </ScrollView>
    );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
    return (
        <Text className="text-secondary6 text-xs font-semibold uppercase tracking-wider mt-6 mb-3">{children}</Text>
    );
}

function Label({ children }: { children: React.ReactNode }) {
    return <Text className="text-secondary6 self-start mb-1 ml-2">{children}</Text>;
}

function SmallButton({ label, onPress, destructive = false }: { label: string; onPress: () => void; destructive?: boolean }) {
    return (
        <Pressable onPress={onPress} className="flex-row items-center gap-1 rounded-xl bg-primary1 px-3 py-2">
            <Ionicons
                name={destructive ? "trash-outline" : "close-circle-outline"}
                size={16}
                color={destructive ? colorSet.red7 : colorSet.secondary6}
            />
            <Text style={{ color: destructive ? colorSet.red7 : colorSet.white }}>{label}</Text>
        </Pressable>
    );
}
