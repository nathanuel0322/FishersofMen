import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Redirect, router, useIsFocused, useLocalSearchParams } from "expo-router";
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
import MemberRow from "@/components/church/MemberRow";
import EventCard from "@/components/church/EventCard";
import {
    BannedUser,
    ChurchMember,
    addChurchAdmin,
    banChurchMember,
    getChurchBans,
    getChurchMembers,
    removeChurchAdmin,
    removeChurchMember,
    transferChurchOwnership,
    unbanChurchMember,
} from "@/components/church/admin";
import { ChurchEvent, createEvent, deleteEvent, getUpcomingEvents, parseLocalDateTime } from "@/components/church/events";

type Tab = "details" | "reports" | "members" | "banned" | "events";
const TABS: { key: Tab; label: string }[] = [
    { key: "details", label: "Details" },
    { key: "reports", label: "Reports" },
    { key: "members", label: "Members" },
    { key: "banned", label: "Banned" },
    { key: "events", label: "Events" },
];

type EditableField = "name" | "formatted_address" | "website" | "phone" | "service_times" | "about";

interface FeedReport {
    id: number;
    created_at: string;
    reason: string;
    post: { id: number; title: string; body: string; church_id: number } | null;
    comment: { id: number; content: string; post: { church_id: number } | null } | null;
    reported: { username: string } | null;
}

export default function ManageChurch() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { user, refreshUser } = useContext(AuthContext);
    const focused = useIsFocused();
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
    const [tab, setTab] = useState<Tab>("details");
    const [members, setMembers] = useState<ChurchMember[]>([]);
    const [bans, setBans] = useState<BannedUser[]>([]);
    const [events, setEvents] = useState<ChurchEvent[]>([]);
    const [eventForm, setEventForm] = useState({ title: "", date: "", time: "", location: "", description: "" });
    const [savingEvent, setSavingEvent] = useState(false);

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
        loadReports();
    }, [churchId, loadReports]);

    const loadMembers = useCallback(async () => {
        try {
            setMembers(await getChurchMembers(churchId));
        } catch (error) {
            toastError(error instanceof Error ? error.message : "Couldn't load members.");
        }
    }, [churchId]);
    const loadBans = useCallback(async () => {
        try {
            setBans(await getChurchBans(churchId));
        } catch (error) {
            toastError(error instanceof Error ? error.message : "Couldn't load banned people.");
        }
    }, [churchId]);
    const loadEvents = useCallback(async () => {
        try {
            setEvents(await getUpcomingEvents(churchId, 50));
        } catch {
            toastError("Couldn't load events.");
        }
    }, [churchId]);

    // Reload the lists whenever the screen is focused, so they never go stale behind other screens.
    useEffect(() => {
        if (!focused) return;
        loadMembers();
        loadBans();
        loadEvents();
    }, [focused, loadMembers, loadBans, loadEvents]);

    const myRole = members.find((member) => member.id === user?.id)?.role ?? null;
    const isOwner = myRole === "owner";

    /** Runs a membership action, then refreshes the lists (and our own roles, which it may have changed). */
    const act = async (action: () => Promise<unknown>, success: string) => {
        try {
            await action();
            toastSuccess(success);
        } catch (error) {
            toastError(error instanceof Error ? error.message : "Something went wrong.");
        }
        await Promise.all([loadMembers(), loadBans()]);
        refreshUser();
    };

    const confirm = (title: string, message: string, label: string, onConfirm: () => void, destructive = true) =>
        Alert.alert(title, message, [
            { text: "Cancel", style: "cancel" },
            { text: label, style: destructive ? "destructive" : "default", onPress: onConfirm },
        ]);

    const openMemberActions = (member: ChurchMember) => {
        const who = member.name || `@${member.username}`;
        const buttons: { text: string; style?: "destructive" | "cancel"; onPress?: () => void }[] = [];
        if (isOwner && member.role === null)
            buttons.push({ text: "Make admin", onPress: () => act(() => addChurchAdmin(churchId, member.id), `${who} is now an admin.`) });
        if (isOwner && member.role === "admin")
            buttons.push({ text: "Remove admin", onPress: () => act(() => removeChurchAdmin(churchId, member.id), `${who} is no longer an admin.`) });
        if (isOwner && member.role !== "owner")
            buttons.push({
                text: "Make owner",
                onPress: () =>
                    confirm("Transfer ownership?", `${who} will become the owner and you'll become an admin.`, "Transfer", () =>
                        act(() => transferChurchOwnership(churchId, member.id), `${who} is now the owner.`)
                    , false),
            });
        if (member.role === null) {
            buttons.push({
                text: "Remove from church",
                style: "destructive",
                onPress: () =>
                    confirm("Remove from church?", `${who} will leave this church and can rejoin later.`, "Remove", () =>
                        act(() => removeChurchMember(churchId, member.id), `${who} was removed.`)
                    ),
            });
            buttons.push({
                text: "Ban",
                style: "destructive",
                onPress: () =>
                    confirm("Ban this person?", `${who} will be removed and can't rejoin this church.`, "Ban", () =>
                        act(() => banChurchMember(churchId, member.id), `${who} was banned.`)
                    ),
            });
        }
        if (buttons.length === 0) return;
        Alert.alert(who, undefined, [...buttons, { text: "Cancel", style: "cancel" }]);
    };

    const stepDown = () =>
        confirm("Step down as admin?", "You'll lose access to these tools.", "Step down", () =>
            act(() => removeChurchAdmin(churchId, user!.id), "You stepped down.")
        );

    const addEvent = async () => {
        const title = eventForm.title.trim();
        if (!title) return toastError("Give the event a title.");
        const startsAt = parseLocalDateTime(eventForm.date, eventForm.time);
        if (!startsAt) return toastError("Enter the date as YYYY-MM-DD and the time as HH:MM (24-hour clock).");
        if (startsAt.getTime() < Date.now()) return toastError("That start time has already passed.");
        setSavingEvent(true);
        try {
            await createEvent(churchId, {
                title,
                startsAt,
                location: eventForm.location.trim(),
                description: eventForm.description.trim(),
            });
            setEventForm({ title: "", date: "", time: "", location: "", description: "" });
            toastSuccess("Event added.");
            loadEvents();
        } catch {
            toastError("Couldn't add the event.");
        } finally {
            setSavingEvent(false);
        }
    };

    const removeEvent = (event: ChurchEvent) =>
        confirm("Delete this event?", event.title, "Delete", async () => {
            try {
                await deleteEvent(event.id);
                setEvents((current) => current.filter((e) => e.id !== event.id));
            } catch {
                toastError("Couldn't delete the event.");
            }
        });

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
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-2">
                    {TABS.map(({ key, label }) => (
                        <Pressable
                            key={key}
                            onPress={() => setTab(key)}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: tab === key }}
                            className={`rounded-full px-4 py-2 ${tab === key ? "bg-primary4" : "bg-neutral11"}`}
                        >
                            <Text className="text-white font-semibold">{label}</Text>
                        </Pressable>
                    ))}
                </ScrollView>

                {tab === "reports" && (
                <>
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

                </>
                )}

                {tab === "details" && (
                <>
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

                </>
                )}

                {tab === "members" && (
                <>
                <SectionTitle>Members</SectionTitle>
                {members.length === 0 && <Text className="text-secondary6">No members yet.</Text>}
                {members.map((member) => (
                    <MemberRow
                        key={member.id}
                        imgurl={member.imgurl}
                        name={member.name}
                        username={member.username}
                        badge={member.role}
                        subtitle={member.is_member ? undefined : "not a member"}
                        onPress={
                            member.id !== user.id && (isOwner || member.role === null) ? () => openMemberActions(member) : undefined
                        }
                    />
                ))}
                {myRole === "admin" && (
                    <View className="items-center mt-4">
                        <FormButton buttonTitle="Step down as admin" style={{ backgroundColor: colorSet.neutral11 }} onPress={stepDown} />
                    </View>
                )}
                </>
                )}

                {tab === "banned" && (
                <>
                <SectionTitle>Banned</SectionTitle>
                {bans.length === 0 && <Text className="text-secondary6">No one is banned.</Text>}
                {bans.map((banned) => (
                    <View key={banned.id} className="flex-row items-center">
                        <View className="flex-1">
                            <MemberRow
                                imgurl={banned.imgurl}
                                name={banned.name}
                                username={banned.username}
                                subtitle={`banned ${formatDistanceToNow(new Date(banned.banned_at), { addSuffix: true })}`}
                            />
                        </View>
                        <SmallButton
                            label="Unban"
                            onPress={() => act(() => unbanChurchMember(churchId, banned.id), "Unbanned.")}
                        />
                    </View>
                ))}
                </>
                )}

                {tab === "events" && (
                <>
                <SectionTitle>Add an event</SectionTitle>
                <View className="items-center">
                    <FormInput
                        labelValue={eventForm.title}
                        onChangeText={(title) => setEventForm((f) => ({ ...f, title }))}
                        placeholderText="Title"
                        maxLength={120}
                    />
                    <FormInput
                        labelValue={eventForm.date}
                        onChangeText={(date) => setEventForm((f) => ({ ...f, date }))}
                        placeholderText="Date (YYYY-MM-DD)"
                        keyboardType="numbers-and-punctuation"
                        autoCorrect={false}
                        maxLength={10}
                    />
                    <FormInput
                        labelValue={eventForm.time}
                        onChangeText={(time) => setEventForm((f) => ({ ...f, time }))}
                        placeholderText="Start time (HH:MM, 24-hour clock)"
                        keyboardType="numbers-and-punctuation"
                        autoCorrect={false}
                        maxLength={5}
                    />
                    <FormInput
                        labelValue={eventForm.location}
                        onChangeText={(location) => setEventForm((f) => ({ ...f, location }))}
                        placeholderText="Location (optional)"
                        maxLength={200}
                    />
                    <FormInput
                        labelValue={eventForm.description}
                        onChangeText={(description) => setEventForm((f) => ({ ...f, description }))}
                        placeholderText="Description (optional)"
                        multiline
                        maxLength={1000}
                    />
                    <FormButton buttonTitle="Add Event" onPress={addEvent} loading={savingEvent} />
                </View>
                <SectionTitle>Upcoming events</SectionTitle>
                {events.length === 0 ? (
                    <Text className="text-secondary6">No upcoming events.</Text>
                ) : (
                    <View className="gap-3">
                        {events.map((event) => (
                            <EventCard key={event.id} event={event} onDelete={() => removeEvent(event)} />
                        ))}
                    </View>
                )}
                </>
                )}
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
