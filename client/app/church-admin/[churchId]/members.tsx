import React, { useCallback, useContext, useState } from "react";
import { ActivityIndicator, Alert, AlertButton, ScrollView, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PersonRow, { PillButton } from "@/components/profile/PersonRow";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import {
    BannedUser,
    ChurchMember,
    addAdmin,
    banMember,
    errorMessage,
    fetchBans,
    fetchMembers,
    removeAdmin,
    removeMember,
    unbanMember,
} from "@/components/church-admin/admin";

const label = (p: { name: string | null; username: string | null }) => p.name || p.username || "this member";

export default function ChurchMembers() {
    const { churchId: churchIdParam } = useLocalSearchParams<{ churchId: string }>();
    const churchId = Number(churchIdParam);
    const { user } = useContext(AuthContext);
    const [members, setMembers] = useState<ChurchMember[]>([]);
    const [bans, setBans] = useState<BannedUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState<string | null>(null);
    const [working, setWorking] = useState<string | null>(null);
    const [query, setQuery] = useState("");

    const load = useCallback(async () => {
        try {
            const [m, b] = await Promise.all([fetchMembers(churchId), fetchBans(churchId)]);
            setMembers(m);
            setBans(b);
            setFailed(null);
        } catch (e) {
            setFailed(errorMessage(e, "Couldn't load members."));
        }
    }, [churchId]);

    useFocusEffect(
        useCallback(() => {
            load().finally(() => setLoading(false));
        }, [load])
    );

    // run an action, then reload so counts and roles come from the database (or run `after` instead,
    // e.g. leaving the screen once you've stepped down)
    const run = async (
        personId: string,
        action: () => Promise<void>,
        success: string,
        failure: string,
        after?: () => void
    ) => {
        setWorking(personId);
        try {
            await action();
            toastSuccess(success);
            if (after) after();
            else await load();
        } catch (e) {
            toastError(errorMessage(e, failure));
        } finally {
            setWorking(null);
        }
    };

    const confirm = (title: string, message: string, actionLabel: string, onConfirm: () => void) =>
        Alert.alert(title, message, [
            { text: "Cancel", style: "cancel" },
            { text: actionLabel, style: "destructive", onPress: onConfirm },
        ]);

    const openMenu = (member: ChurchMember) => {
        const name = label(member);
        const isMe = member.id === user?.id;
        const buttons: AlertButton[] = [];
        if (member.is_admin) {
            buttons.push({
                text: isMe ? "Step down as admin" : "Remove admin role",
                style: "destructive",
                onPress: () =>
                    confirm(
                        isMe ? "Step down as admin?" : `Remove ${name} as an admin?`,
                        isMe
                            ? "You'll lose access to this church's admin tools. Another admin can add you back."
                            : "They'll stay a member but lose access to the admin tools.",
                        isMe ? "Step down" : "Remove",
                        () =>
                            run(
                                member.id,
                                () => removeAdmin(churchId, member.id),
                                isMe ? "You're no longer an admin." : "Admin role removed.",
                                "Couldn't remove the admin role.",
                                isMe ? () => router.replace("/church-admin") : undefined
                            )
                    ),
            });
        } else {
            buttons.push(
                {
                    text: "Make admin",
                    onPress: () =>
                        confirm(
                            `Make ${name} an admin?`,
                            "They'll be able to edit the church profile, manage members (including other admins) and handle reports.",
                            "Make admin",
                            () => run(member.id, () => addAdmin(churchId, member.id), "Admin added.", "Couldn't add the admin.")
                        ),
                },
                {
                    text: "Remove from church",
                    style: "destructive",
                    onPress: () =>
                        confirm(
                            `Remove ${name}?`,
                            "They'll no longer see this church's feed. They can join again later.",
                            "Remove",
                            () => run(member.id, () => removeMember(member.id), "Member removed.", "Couldn't remove the member.")
                        ),
                },
                {
                    text: "Ban from church",
                    style: "destructive",
                    onPress: () =>
                        confirm(
                            `Ban ${name}?`,
                            "They'll be removed and can't rejoin until an admin unbans them. Their existing posts stay unless you delete them.",
                            "Ban",
                            () => run(member.id, () => banMember(churchId, member.id), "Banned.", "Couldn't ban the member.")
                        ),
                }
            );
        }
        buttons.push({ text: "Cancel", style: "cancel" });
        Alert.alert(name, member.is_admin ? "Admin" : "Member", buttons);
    };

    const term = query.trim().toLowerCase();
    const matches = (p: { name: string | null; username: string | null }) =>
        !term || [p.name, p.username].some((v) => v?.toLowerCase().includes(term));
    const admins = members.filter((m) => m.is_admin && matches(m));
    const regular = members.filter((m) => !m.is_admin && matches(m));
    const banned = bans.filter(matches);

    const memberRow = (member: ChurchMember) => (
        <PersonRow key={member.id} person={member} subtitle={member.id === user?.id ? "You" : undefined}>
            {working === member.id ? (
                <ActivityIndicator color="white" />
            ) : (
                <PillButton label="Manage" disabled={working !== null} onPress={() => openMenu(member)} />
            )}
        </PersonRow>
    );

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Members" />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : failed ? (
                <Text className="text-white text-xl text-center mt-[30vh] px-8">{failed}</Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4" keyboardShouldPersistTaps="handled">
                    <TextInput
                        className="rounded-xl px-4 py-3 text-white text-base"
                        style={{ backgroundColor: colorSet.neutral11 }}
                        placeholder="Search members"
                        placeholderTextColor="#808080"
                        value={query}
                        onChangeText={setQuery}
                        autoCapitalize="none"
                        autoCorrect={false}
                    />
                    <Section title={`Admins (${admins.length})`} />
                    {admins.map(memberRow)}
                    <Section title={`Members (${regular.length})`} />
                    {regular.length === 0 ? (
                        <Text className="text-secondary6">{term ? "No matches." : "No other members yet."}</Text>
                    ) : (
                        regular.map(memberRow)
                    )}
                    {banned.length > 0 && <Section title={`Banned (${banned.length})`} />}
                    {banned.map((person) => (
                        <PersonRow key={person.id} person={person} subtitle="Can't rejoin">
                            {working === person.id ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <PillButton
                                    label="Unban"
                                    disabled={working !== null}
                                    onPress={() =>
                                        confirm(
                                            `Unban ${label(person)}?`,
                                            "They'll be able to join this church again. They won't be added back automatically.",
                                            "Unban",
                                            () =>
                                                run(
                                                    person.id,
                                                    () => unbanMember(churchId, person.id),
                                                    "Unbanned.",
                                                    "Couldn't unban."
                                                )
                                        )
                                    }
                                />
                            )}
                        </PersonRow>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

function Section({ title }: { title: string }) {
    return <Text className="text-secondary6 text-sm uppercase mt-2">{title}</Text>;
}
