import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { format, isToday } from "date-fns";
import { supabase } from "@/supabase";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { confirmAction, errorMessage, toastError } from "@/components/GlobalFunctions";
import { CHAT_PAGE_SIZE, deleteMessage, fetchMessages, sendMessage } from "@/components/data/posts";
import { displayName, fetchProfiles } from "@/components/data/profiles";
import { listBlockedIds } from "@/components/data/social";
import { ChatMessage, Profile } from "@/components/types";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Avatar from "@/components/ui/Avatar";
import ActionSheet, { SheetAction } from "@/components/ui/ActionSheet";
import ReportSheet from "@/components/ui/ReportSheet";
import EmptyState from "@/components/ui/EmptyState";

export default function ChurchChat() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { user, churches, membership } = useContext(AuthContext);
    const church = churches.find((c) => c.id === churchId);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [hasMore, setHasMore] = useState(true);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [selected, setSelected] = useState<ChatMessage | null>(null);
    const [reporting, setReporting] = useState<ChatMessage | null>(null);
    const [blocked, setBlocked] = useState<string[]>([]);
    const profileCache = useRef(new Map<string, Profile>());
    const loadingMore = useRef(false);

    const isMember = membership?.church_id === churchId && membership.status === "active";
    const isAdmin = isMember && membership?.role !== "member";

    const remember = (rows: ChatMessage[]) =>
        rows.forEach((m) => m.author && profileCache.current.set(m.user_id, m.author));

    useEffect(() => {
        if (!isMember || !user) return;
        fetchMessages(churchId)
            .then((rows) => {
                remember(rows);
                setMessages(rows);
                setHasMore(rows.length === CHAT_PAGE_SIZE);
            })
            .catch((e) => toastError(errorMessage(e)))
            .finally(() => setLoading(false));
        listBlockedIds(user.id)
            .then(setBlocked)
            .catch(() => {});

        const channel = supabase
            .channel(`church-chat-${churchId}`)
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "church_messages", filter: `church_id=eq.${churchId}` },
                async (payload) => {
                    const message = payload.new as ChatMessage;
                    if (!profileCache.current.has(message.user_id)) {
                        const profiles = await fetchProfiles([message.user_id]).catch(() => new Map());
                        profiles.forEach((p, key) => profileCache.current.set(key, p));
                    }
                    message.author = profileCache.current.get(message.user_id);
                    setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [message, ...prev]));
                }
            )
            .on("postgres_changes", { event: "DELETE", schema: "public", table: "church_messages" }, (payload) => {
                const removedId = (payload.old as { id?: number }).id;
                if (removedId) setMessages((prev) => prev.filter((m) => m.id !== removedId));
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [churchId, isMember, user?.id]);

    const loadOlder = useCallback(async () => {
        if (!hasMore || loadingMore.current || messages.length === 0) return;
        loadingMore.current = true;
        try {
            const older = await fetchMessages(churchId, messages[messages.length - 1].id);
            remember(older);
            setMessages((prev) => [...prev, ...older]);
            setHasMore(older.length === CHAT_PAGE_SIZE);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            loadingMore.current = false;
        }
    }, [hasMore, messages, churchId]);

    const send = async () => {
        const body = draft.trim();
        if (!body || !user) return;
        setSending(true);
        try {
            await sendMessage(churchId, user.id, body);
            setDraft("");
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setSending(false);
        }
    };

    const actionsFor = (message: ChatMessage): SheetAction[] => {
        const actions: SheetAction[] = [
            { label: "View profile", icon: "person-outline", onPress: () => router.push(`/user/${message.user_id}`) },
        ];
        if (message.user_id !== user?.id)
            actions.push({ label: "Report message", icon: "flag-outline", onPress: () => setReporting(message) });
        if (message.user_id === user?.id || isAdmin)
            actions.push({
                label: "Delete message",
                icon: "trash-outline",
                destructive: true,
                onPress: async () => {
                    if (
                        !(await confirmAction("Delete this message?", "", { confirmText: "Delete", destructive: true }))
                    )
                        return;
                    try {
                        await deleteMessage(message.id);
                        setMessages((prev) => prev.filter((m) => m.id !== message.id));
                    } catch (e) {
                        toastError(errorMessage(e));
                    }
                },
            });
        return actions;
    };

    if (!isMember)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Chat" />
                <EmptyState
                    icon="lock-closed-outline"
                    title="Members only"
                    subtitle={`Join ${church?.name ?? "this church"} to chat with its members.`}
                />
            </View>
        );

    const visible = messages.filter((m) => !blocked.includes(m.user_id));

    return (
        <KeyboardAvoidingView
            className="flex-1 bg-primary1"
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
        >
            <ScreenHeader title={church ? `${church.name}` : "Chat"} />
            {loading ? (
                <ActivityIndicator size="large" style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={visible}
                    inverted
                    keyExtractor={(m) => m.id.toString()}
                    onEndReached={loadOlder}
                    onEndReachedThreshold={0.3}
                    contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
                    ListEmptyComponent={
                        // Inverted lists flip their children, so flip the empty state back.
                        <View style={{ transform: [{ scaleY: -1 }] }}>
                            <EmptyState
                                icon="chatbubbles-outline"
                                title="No messages yet"
                                subtitle="Say hello to your church!"
                            />
                        </View>
                    }
                    renderItem={({ item, index }) => {
                        const mine = item.user_id === user?.id;
                        // The list is newest-first, so the "previous" message is the next item.
                        const previous = visible[index + 1];
                        const showName = !mine && previous?.user_id !== item.user_id;
                        const time = new Date(item.created_at);
                        return (
                            <Pressable
                                onLongPress={() => setSelected(item)}
                                className={`flex-row mb-1.5 ${mine ? "justify-end" : "justify-start"} ${showName ? "mt-2" : ""}`}
                            >
                                {!mine && (
                                    <View style={{ width: 36, marginRight: 6 }}>
                                        {showName && (
                                            <TouchableOpacity onPress={() => router.push(`/user/${item.user_id}`)}>
                                                <Avatar uri={item.author?.imgurl} size={32} />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                )}
                                <View style={{ maxWidth: "78%" }}>
                                    {showName && (
                                        <Text className="text-secondary6 text-xs mb-0.5 ml-1">
                                            {displayName(item.author)}
                                        </Text>
                                    )}
                                    <View
                                        className="rounded-2xl px-3.5 py-2"
                                        style={{ backgroundColor: mine ? colorSet.primary4 : colorSet.neutral11 }}
                                    >
                                        <Text className="text-white text-base">{item.body}</Text>
                                        <Text
                                            className="text-[10px] mt-0.5 self-end"
                                            style={{ color: mine ? "rgba(255,255,255,0.75)" : colorSet.secondary6 }}
                                        >
                                            {format(time, isToday(time) ? "h:mm a" : "MMM d, h:mm a")}
                                        </Text>
                                    </View>
                                </View>
                            </Pressable>
                        );
                    }}
                />
            )}
            <View className="flex-row items-end gap-2 px-3 pt-2 pb-6 bg-neutral12">
                <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Message"
                    placeholderTextColor="#6B6F80"
                    multiline
                    maxLength={2000}
                    style={{
                        flex: 1,
                        backgroundColor: colorSet.neutral11,
                        color: "white",
                        borderRadius: 20,
                        paddingHorizontal: 16,
                        paddingTop: 10,
                        paddingBottom: 10,
                        fontSize: 16,
                        maxHeight: 120,
                    }}
                    onSubmitEditing={Platform.OS === "web" ? send : undefined}
                    submitBehavior={Platform.OS === "web" ? "submit" : undefined}
                />
                <TouchableOpacity
                    onPress={send}
                    disabled={sending || !draft.trim()}
                    accessibilityLabel="Send"
                    className="w-11 h-11 rounded-full items-center justify-center"
                    style={{ backgroundColor: draft.trim() ? colorSet.primary4 : colorSet.neutral11 }}
                >
                    {sending ? <ActivityIndicator color="white" /> : <Ionicons name="send" size={18} color="white" />}
                </TouchableOpacity>
            </View>
            <ActionSheet
                visible={!!selected}
                actions={selected ? actionsFor(selected) : []}
                onClose={() => setSelected(null)}
            />
            <ReportSheet
                visible={!!reporting}
                onClose={() => setReporting(null)}
                targetType="message"
                targetId={reporting?.id ?? ""}
            />
        </KeyboardAvoidingView>
    );
}
