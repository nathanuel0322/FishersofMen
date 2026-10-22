import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { format } from "date-fns";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { confirmAction, errorMessage, toastError, toastSuccess } from "@/components/GlobalFunctions";
import {
    ChurchProfileFields,
    approveMember,
    createEvent,
    deleteEvent,
    fetchChurch,
    listEvents,
    listMembers,
    removeMember,
    roleLabel,
    setMemberRole,
    updateChurch,
} from "@/components/data/churches";
import { displayName } from "@/components/data/profiles";
import { Church, ChurchEvent, ChurchMember, JoinPolicy } from "@/components/types";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Segmented from "@/components/ui/Segmented";
import Field from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import ActionSheet, { SheetAction } from "@/components/ui/ActionSheet";
import EmptyState from "@/components/ui/EmptyState";
import UserRow from "@/components/people/UserRow";
import EventCard from "@/components/church/EventCard";

const SECTIONS = ["Profile", "Members", "Events"] as const;
type Section = (typeof SECTIONS)[number];

export default function ManageChurch() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const churchId = Number(id);
    const { membership, refreshMembership } = useContext(AuthContext);
    const [section, setSection] = useState<Section>("Profile");
    const [church, setChurch] = useState<Church | null>(null);

    const isAdmin =
        membership?.church_id === churchId &&
        membership.status === "active" &&
        (membership.role === "admin" || membership.role === "owner");

    useEffect(() => {
        fetchChurch(churchId)
            .then(setChurch)
            .catch((e) => toastError(errorMessage(e)));
    }, [churchId]);

    if (!isAdmin)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Manage church" />
                <EmptyState
                    icon="lock-closed-outline"
                    title="Admins only"
                    subtitle="Only this church's admins can manage it."
                />
            </View>
        );

    return (
        <KeyboardAvoidingView className="flex-1 bg-primary1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScreenHeader title={church?.name ?? "Manage church"} />
            <View className="px-4 pb-3 gap-3" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
                <Button
                    title="Post an announcement"
                    icon="megaphone"
                    onPress={() => router.push({ pathname: "/compose", params: { announcement: "1" } })}
                />
                <Segmented options={SECTIONS} value={section} onChange={setSection} />
            </View>
            {!church ? (
                <ActivityIndicator size="large" style={{ marginTop: 40 }} />
            ) : section === "Profile" ? (
                <ProfileSection church={church} onSaved={setChurch} />
            ) : section === "Members" ? (
                <MembersSection
                    churchId={churchId}
                    isOwner={membership?.role === "owner"}
                    onRolesChanged={refreshMembership}
                />
            ) : (
                <EventsSection churchId={churchId} />
            )}
        </KeyboardAvoidingView>
    );
}

function ProfileSection({ church, onSaved }: { church: Church; onSaved: (church: Church) => void }) {
    const { setChurches } = useContext(AuthContext);
    const [form, setForm] = useState<ChurchProfileFields>({
        name: church.name,
        description: church.description ?? "",
        denomination: church.denomination ?? "",
        service_times: church.service_times ?? "",
        website: church.website ?? "",
        phone: church.phone ?? "",
        email: church.email ?? "",
        join_policy: church.join_policy ?? "open",
    });
    const [saving, setSaving] = useState(false);
    const set = (key: keyof ChurchProfileFields) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

    const save = async () => {
        if (!form.name.trim()) {
            toastError("The church needs a name");
            return;
        }
        setSaving(true);
        try {
            // Store blanks as null so the church page hides empty sections.
            const cleaned = Object.fromEntries(
                Object.entries(form).map(([k, v]) => [k, typeof v === "string" && v.trim() === "" ? null : v?.trim()])
            ) as Partial<ChurchProfileFields>;
            const updated = await updateChurch(church.id, cleaned);
            onSaved(updated);
            setChurches((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            toastSuccess("Church profile saved");
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ScrollView
            contentContainerStyle={{
                padding: 16,
                paddingBottom: 48,
                maxWidth: 720,
                width: "100%",
                alignSelf: "center",
            }}
        >
            <Field label="Name" value={form.name} onChangeText={set("name")} maxLength={120} />
            <Field
                label="Denomination"
                placeholder="e.g. Baptist, Non-denominational"
                value={form.denomination ?? ""}
                onChangeText={set("denomination")}
                maxLength={80}
            />
            <Field
                label="About"
                placeholder="What should visitors know about your church?"
                value={form.description ?? ""}
                onChangeText={set("description")}
                multiline
                maxLength={1500}
            />
            <Field
                label="Service times"
                placeholder={"Sunday 9:00 AM & 11:00 AM\nWednesday Bible Study 7:00 PM"}
                value={form.service_times ?? ""}
                onChangeText={set("service_times")}
                multiline
                maxLength={500}
            />
            <Field
                label="Website"
                placeholder="example.org"
                value={form.website ?? ""}
                onChangeText={set("website")}
                autoCapitalize="none"
                keyboardType="url"
            />
            <Field label="Phone" value={form.phone ?? ""} onChangeText={set("phone")} keyboardType="phone-pad" />
            <Field
                label="Email"
                value={form.email ?? ""}
                onChangeText={set("email")}
                autoCapitalize="none"
                keyboardType="email-address"
            />
            <Text className="text-secondary6 text-sm mb-1.5 ml-1">Who can join?</Text>
            <Segmented<JoinPolicy>
                options={["open", "approval"]}
                labels={{ open: "Anyone", approval: "Admin approval" }}
                value={form.join_policy ?? "open"}
                onChange={(join_policy) => setForm((f) => ({ ...f, join_policy }))}
            />
            <View className="mt-6">
                <Button title="Save changes" onPress={save} loading={saving} />
            </View>
        </ScrollView>
    );
}

function MembersSection({
    churchId,
    isOwner,
    onRolesChanged,
}: {
    churchId: number;
    isOwner: boolean;
    onRolesChanged: () => void;
}) {
    const { user } = useContext(AuthContext);
    const [members, setMembers] = useState<ChurchMember[] | null>(null);
    const [selected, setSelected] = useState<ChurchMember | null>(null);

    const load = useCallback(() => {
        listMembers(churchId)
            .then(setMembers)
            .catch((e) => toastError(errorMessage(e)));
    }, [churchId]);

    useEffect(load, [load]);

    const run = async (action: () => Promise<void>, success: string) => {
        try {
            await action();
            toastSuccess(success);
            load();
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    if (!members) return <ActivityIndicator size="large" style={{ marginTop: 40 }} />;

    const pending = members.filter((m) => m.status === "pending");
    const active = members.filter((m) => m.status === "active");

    const actionsFor = (m: ChurchMember): SheetAction[] => {
        const name = displayName(m.profile);
        const actions: SheetAction[] = [
            { label: "View profile", icon: "person-outline", onPress: () => router.push(`/user/${m.user_id}`) },
        ];
        if (m.user_id === user?.id || m.role === "owner") return actions;
        if (isOwner) {
            actions.push(
                m.role === "admin"
                    ? {
                          label: "Remove admin role",
                          icon: "shield-outline",
                          onPress: () =>
                              run(() => setMemberRole(churchId, m.user_id, "member"), `${name} is now a member`),
                      }
                    : {
                          label: "Make admin",
                          icon: "shield-checkmark-outline",
                          onPress: () =>
                              run(() => setMemberRole(churchId, m.user_id, "admin"), `${name} is now an admin`),
                      },
                {
                    label: "Transfer ownership",
                    icon: "key-outline",
                    onPress: async () => {
                        const ok = await confirmAction(
                            `Make ${name} the owner?`,
                            "You'll become an admin. Only the owner can manage admins.",
                            { confirmText: "Transfer" }
                        );
                        if (ok)
                            await run(async () => {
                                await setMemberRole(churchId, m.user_id, "owner");
                                onRolesChanged();
                            }, `${name} now owns this church`);
                    },
                }
            );
        }
        if (m.role === "member" || isOwner)
            actions.push({
                label: "Remove from church",
                icon: "person-remove-outline",
                destructive: true,
                onPress: async () => {
                    const ok = await confirmAction(`Remove ${name}?`, "", { confirmText: "Remove", destructive: true });
                    if (ok) await run(() => removeMember(churchId, m.user_id), `${name} was removed`);
                },
            });
        return actions;
    };

    return (
        <ScrollView contentContainerStyle={{ paddingBottom: 48, maxWidth: 720, width: "100%", alignSelf: "center" }}>
            {pending.length > 0 && (
                <>
                    <Text className="text-white text-lg font-semibold px-4 mt-2">Requests ({pending.length})</Text>
                    {pending.map((m) =>
                        m.profile ? (
                            <UserRow
                                key={m.user_id}
                                profile={m.profile}
                                subtitle={`Requested ${format(new Date(m.created_at), "MMM d")}`}
                                right={
                                    <View className="flex-row gap-2">
                                        <Button
                                            small
                                            title="Approve"
                                            onPress={() =>
                                                run(() => approveMember(churchId, m.user_id), "Member approved")
                                            }
                                        />
                                        <Button
                                            small
                                            variant="secondary"
                                            title="Decline"
                                            onPress={() =>
                                                run(() => removeMember(churchId, m.user_id), "Request declined")
                                            }
                                        />
                                    </View>
                                }
                            />
                        ) : null
                    )}
                </>
            )}
            <Text className="text-white text-lg font-semibold px-4 mt-4">Members ({active.length})</Text>
            {active.map((m) =>
                m.profile ? (
                    <UserRow
                        key={m.user_id}
                        profile={m.profile}
                        onPress={() => setSelected(m)}
                        right={
                            m.role !== "member" ? (
                                <View
                                    className="rounded-full px-3 py-1"
                                    style={{ backgroundColor: colorSet.neutral11 }}
                                >
                                    <Text style={{ color: colorSet.primary4, fontWeight: "600", fontSize: 12 }}>
                                        {roleLabel[m.role]}
                                    </Text>
                                </View>
                            ) : (
                                <Ionicons name="ellipsis-horizontal" size={20} color={colorSet.secondary6} />
                            )
                        }
                    />
                ) : null
            )}
            <ActionSheet
                visible={!!selected}
                title={selected ? displayName(selected.profile) : undefined}
                actions={selected ? actionsFor(selected) : []}
                onClose={() => setSelected(null)}
            />
        </ScrollView>
    );
}

// Accepts "14:30", "2:30 pm", "2pm".
function parseTime(input: string): { hours: number; minutes: number } | null {
    const match = input
        .trim()
        .toLowerCase()
        .match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? 0);
    const meridiem = match[3];
    if (minutes > 59) return null;
    if (meridiem) {
        if (hours < 1 || hours > 12) return null;
        if (meridiem === "pm" && hours !== 12) hours += 12;
        if (meridiem === "am" && hours === 12) hours = 0;
    } else if (hours > 23) return null;
    return { hours, minutes };
}

function parseDate(input: string): { year: number; month: number; day: number } | null {
    const match = input.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return null;
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year, month, day };
}

function EventsSection({ churchId }: { churchId: number }) {
    const [events, setEvents] = useState<ChurchEvent[] | null>(null);
    const [title, setTitle] = useState("");
    const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [location, setLocation] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(() => {
        listEvents(churchId)
            .then(setEvents)
            .catch((e) => toastError(errorMessage(e)));
    }, [churchId]);

    useEffect(load, [load]);

    const add = async () => {
        const day = parseDate(date);
        const start = parseTime(startTime);
        const end = endTime.trim() ? parseTime(endTime) : null;
        if (!title.trim()) return toastError("Give the event a title");
        if (!day) return toastError("Use the date format YYYY-MM-DD");
        if (!start) return toastError("Enter a start time like 10:30 AM");
        if (endTime.trim() && !end) return toastError("Enter an end time like 12:00 PM");

        const startsAt = new Date(day.year, day.month - 1, day.day, start.hours, start.minutes);
        const endsAt = end ? new Date(day.year, day.month - 1, day.day, end.hours, end.minutes) : null;
        if (endsAt && endsAt < startsAt) return toastError("The event can't end before it starts");

        setSaving(true);
        try {
            await createEvent({
                church_id: churchId,
                title: title.trim(),
                description: description.trim() || null,
                location: location.trim() || null,
                starts_at: startsAt.toISOString(),
                ends_at: endsAt?.toISOString() ?? null,
            });
            toastSuccess("Event added");
            setTitle("");
            setStartTime("");
            setEndTime("");
            setLocation("");
            setDescription("");
            load();
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    const remove = async (event: ChurchEvent) => {
        const ok = await confirmAction(`Delete "${event.title}"?`, "", { confirmText: "Delete", destructive: true });
        if (!ok) return;
        try {
            await deleteEvent(event.id);
            load();
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    return (
        <ScrollView
            contentContainerStyle={{
                padding: 16,
                paddingBottom: 48,
                maxWidth: 720,
                width: "100%",
                alignSelf: "center",
            }}
        >
            <Text className="text-white text-lg font-semibold mb-3">New event</Text>
            <Field label="Title" placeholder="Sunday Service" value={title} onChangeText={setTitle} maxLength={120} />
            <Field label="Date" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} autoCapitalize="none" />
            <View className="flex-row gap-3">
                <View className="flex-1">
                    <Field label="Starts" placeholder="10:30 AM" value={startTime} onChangeText={setStartTime} />
                </View>
                <View className="flex-1">
                    <Field label="Ends (optional)" placeholder="12:00 PM" value={endTime} onChangeText={setEndTime} />
                </View>
            </View>
            <Field
                label="Location (optional)"
                placeholder="Main sanctuary"
                value={location}
                onChangeText={setLocation}
            />
            <Field
                label="Details (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={1000}
            />
            <Button title="Add event" icon="calendar" onPress={add} loading={saving} />

            <Text className="text-white text-lg font-semibold mt-8 mb-3">Upcoming</Text>
            {!events ? (
                <ActivityIndicator />
            ) : events.length === 0 ? (
                <Text className="text-secondary6">Nothing scheduled yet.</Text>
            ) : (
                events.map((event) => <EventCard key={event.id} event={event} onDelete={() => remove(event)} />)
            )}
        </ScrollView>
    );
}
