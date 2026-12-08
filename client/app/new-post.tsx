import { useContext, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import FormInput from "@/components/FormInput";
import FormButton from "@/components/FormButton";

export default function NewPost() {
    const { user } = useContext(AuthContext);
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [posting, setPosting] = useState(false);

    const submit = async () => {
        if (!user?.church_id) return toastError("Join a church before posting.");
        if (!title.trim()) return toastError("Please add a title.");
        setPosting(true);
        const { error } = await supabase
            .from("posts")
            .insert({ church_id: user.church_id, title: title.trim(), body: body.trim() });
        setPosting(false);
        if (error) return toastError("Couldn't share your post. Please try again.");
        toastSuccess("Posted!");
        router.back();
    };

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScrollView contentContainerClassName="items-center px-6 pt-6 pb-12" keyboardShouldPersistTaps="handled">
                <Text className="text-secondary6 text-center mb-6">
                    Posts are shared with members of your church. Keep it kind — this is a family.
                </Text>
                <FormInput labelValue={title} onChangeText={setTitle} placeholderText="Title" maxLength={120} />
                <FormInput
                    labelValue={body}
                    onChangeText={setBody}
                    placeholderText="What's on your heart?"
                    multiline
                    maxLength={2000}
                />
                <FormButton buttonTitle="Share" onPress={submit} loading={posting} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
