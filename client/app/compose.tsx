import { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { errorMessage, toastError, toastSuccess } from "@/components/GlobalFunctions";
import { createPost } from "@/components/data/posts";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Field from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";

export default function Compose() {
    const { announcement } = useLocalSearchParams<{ announcement?: string }>();
    const { user, membership, churches } = useContext(AuthContext);
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [saving, setSaving] = useState(false);

    const isMember = membership?.status === "active";
    const isAdmin = isMember && membership?.role !== "member";
    const [isAnnouncement, setIsAnnouncement] = useState(isAdmin && announcement === "1");
    const church = churches.find((c) => c.id === membership?.church_id);

    const submit = async () => {
        if (!user || !membership) return;
        if (!body.trim()) {
            toastError("Write something first");
            return;
        }
        setSaving(true);
        try {
            await createPost({
                user_id: user.id,
                church_id: membership.church_id,
                title: title.trim(),
                body: body.trim(),
                is_announcement: isAdmin && isAnnouncement,
            });
            toastSuccess(isAnnouncement ? "Announcement posted" : "Posted!");
            router.back();
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    if (!isMember)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="New post" />
                <EmptyState icon="business-outline" title="Join a church to post" />
            </View>
        );

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScreenHeader title={isAnnouncement ? "New announcement" : "New post"} />
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ padding: 16, maxWidth: 720, width: "100%", alignSelf: "center" }}
            >
                <Text className="text-secondary6 mb-4">Posting to {church?.name ?? "your church"}</Text>
                <Field label="Title (optional)" value={title} onChangeText={setTitle} maxLength={120} />
                <Field
                    label="Post"
                    placeholder="Share a prayer request, encouragement, or what's happening..."
                    value={body}
                    onChangeText={setBody}
                    multiline
                    maxLength={4000}
                    style={{ minHeight: 180 }}
                    autoFocus
                />
                {isAdmin && (
                    <View className="flex-row items-center justify-between bg-neutral11 rounded-2xl px-4 py-3 mb-4">
                        <View className="flex-1 pr-3">
                            <Text className="text-white text-base font-semibold">Announcement</Text>
                            <Text className="text-secondary6 text-sm">
                                Highlighted and pinned to the top of the feed
                            </Text>
                        </View>
                        <Switch
                            value={isAnnouncement}
                            onValueChange={setIsAnnouncement}
                            trackColor={{ false: colorSet.neutral12, true: colorSet.red8 }}
                            thumbColor="white"
                        />
                    </View>
                )}
                <Button title="Post" icon="send" onPress={submit} loading={saving} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
