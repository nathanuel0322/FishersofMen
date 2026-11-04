import React, { useContext, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";

const TITLE_MAX = 120;
const BODY_MAX = 2000;

export default function NewPost() {
    const { user } = useContext(AuthContext);
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [posting, setPosting] = useState(false);

    const canPost = title.trim().length > 0 && body.trim().length > 0 && !posting;

    const submit = async () => {
        if (!user || !canPost) return;
        if (!user.church_id) {
            toastError("Join a church before posting.");
            return;
        }
        setPosting(true);
        const { error } = await supabase
            .from("posts")
            .insert({ user_id: user.id, church_id: user.church_id, title: title.trim(), body: body.trim() });
        setPosting(false);
        if (error) {
            console.error("Error creating post:", error);
            toastError("Couldn't publish your post, please try again.");
            return;
        }
        toastSuccess("Posted!");
        router.back();
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <SettingsStackHeader
                currentPage="New Post"
                right={{
                    icon: posting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text style={{ color: canPost ? colorSet.primary4 : "#808080", fontWeight: "600" }}>Post</Text>
                    ),
                    onPress: submit,
                    accessibilityLabel: "Publish post",
                }}
            />
            <ScrollView contentContainerClassName="px-6 pt-6 pb-32 gap-4" keyboardShouldPersistTaps="handled">
                <TextInput
                    className="rounded-xl px-4 py-3 text-white text-lg font-semibold"
                    style={{ backgroundColor: colorSet.neutral11 }}
                    placeholder="Title"
                    placeholderTextColor="#808080"
                    value={title}
                    onChangeText={setTitle}
                    maxLength={TITLE_MAX}
                />
                <TextInput
                    className="rounded-xl px-4 py-3 text-white text-base"
                    style={{ backgroundColor: colorSet.neutral11, minHeight: 200 }}
                    placeholder="What would you like to share with your church?"
                    placeholderTextColor="#808080"
                    value={body}
                    onChangeText={setBody}
                    maxLength={BODY_MAX}
                    multiline
                    textAlignVertical="top"
                />
                <View className="items-end">
                    <Text className="text-secondary6 text-xs">
                        {body.length}/{BODY_MAX}
                    </Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
