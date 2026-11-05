import React, { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { formatDistanceToNow } from "date-fns";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PersonRow, { PillButton } from "@/components/profile/PersonRow";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import { ChurchReport, banMember, errorMessage, fetchReports, resolveReport } from "@/components/church-admin/admin";

// Reports about posts and comments in this church. Who reported is deliberately not shown.
export default function ChurchReports() {
    const { churchId: churchIdParam } = useLocalSearchParams<{ churchId: string }>();
    const churchId = Number(churchIdParam);
    const [showResolved, setShowResolved] = useState(false);
    const [reports, setReports] = useState<ChurchReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState<string | null>(null);
    const [working, setWorking] = useState<number | null>(null);

    const load = useCallback(async () => {
        try {
            setReports(await fetchReports(churchId, showResolved));
            setFailed(null);
        } catch (e) {
            setFailed(errorMessage(e, "Couldn't load reports."));
        }
    }, [churchId, showResolved]);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load().finally(() => setLoading(false));
        }, [load])
    );

    const run = async (report: ChurchReport, action: () => Promise<void>, success: string, failure: string) => {
        setWorking(report.id);
        try {
            await action();
            toastSuccess(success);
            await load();
        } catch (e) {
            toastError(errorMessage(e, failure));
        } finally {
            setWorking(null);
        }
    };

    const what = (r: ChurchReport) => (r.target_type === "comment" ? "comment" : "post");
    const author = (r: ChurchReport) => r.reported_name || r.reported_username || "this person";

    const removeContent = (r: ChurchReport) =>
        Alert.alert(`Delete this ${what(r)}?`, "It's removed for everyone and the report is marked resolved.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: () =>
                    run(r, () => resolveReport(r.id, true), `${what(r) === "post" ? "Post" : "Comment"} deleted.`, "Couldn't delete it."),
            },
        ]);

    const ban = (r: ChurchReport) =>
        Alert.alert(
            `Ban ${author(r)}?`,
            "They'll be removed from the church and can't rejoin until an admin unbans them (Members screen). The report stays open until you resolve it.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Ban",
                    style: "destructive",
                    onPress: () => run(r, () => banMember(churchId, r.reported_user_id!), "Banned.", "Couldn't ban."),
                },
            ]
        );

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Reports" />
            <View className="flex-row gap-2 px-6 pt-4">
                <Tab label="Open" active={!showResolved} onPress={() => setShowResolved(false)} />
                <Tab label="All" active={showResolved} onPress={() => setShowResolved(true)} />
            </View>
            {loading ? (
                <ActivityIndicator size="large" className="mt-[25vh]" />
            ) : failed ? (
                <Text className="text-white text-xl text-center mt-[25vh] px-8">{failed}</Text>
            ) : reports.length === 0 ? (
                <Text className="text-white text-xl text-center mt-[25vh] px-8">
                    {showResolved ? "No reports yet." : "No open reports. 🎉"}
                </Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                    {reports.map((r) => (
                        <View key={r.id} className="rounded-2xl p-4 gap-3" style={{ backgroundColor: colorSet.neutral11 }}>
                            <View className="flex-row justify-between items-center">
                                <Text className="text-white font-semibold">
                                    Reported {what(r)}
                                    {r.status === "resolved" ? "  ·  Resolved" : ""}
                                </Text>
                                <Text className="text-secondary6 text-xs">
                                    {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                                </Text>
                            </View>
                            <Text className="text-secondary6">Reason: {r.reason}</Text>
                            {r.content_snapshot ? (
                                <View className="rounded-xl p-3 bg-primary1">
                                    <Text className="text-white" numberOfLines={6}>
                                        {r.content_snapshot}
                                    </Text>
                                    {!r.content_exists && (
                                        <Text className="text-secondary6 text-xs mt-2">Already deleted</Text>
                                    )}
                                </View>
                            ) : null}
                            {r.reported_user_id && (
                                <PersonRow
                                    person={{
                                        id: r.reported_user_id,
                                        username: r.reported_username,
                                        name: r.reported_name,
                                        imgurl: r.reported_imgurl,
                                    }}
                                    subtitle="Author"
                                />
                            )}
                            {working === r.id ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <View className="flex-row flex-wrap gap-2">
                                    {r.content_exists && r.post_id != null && (
                                        <PillButton
                                            label={r.target_type === "comment" ? "View post" : "View"}
                                            onPress={() =>
                                                router.push({ pathname: "/post/[postId]", params: { postId: r.post_id! } })
                                            }
                                        />
                                    )}
                                    {r.status === "open" && r.content_exists && (
                                        <PillButton label={`Delete ${what(r)}`} primary onPress={() => removeContent(r)} />
                                    )}
                                    {r.status === "open" && (
                                        <PillButton
                                            label="Dismiss"
                                            onPress={() =>
                                                run(r, () => resolveReport(r.id, false), "Report resolved.", "Couldn't resolve it.")
                                            }
                                        />
                                    )}
                                    {r.reported_user_id && <PillButton label="Ban author" onPress={() => ban(r)} />}
                                </View>
                            )}
                        </View>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

function Tab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    return (
        <TouchableOpacity
            className={`rounded-xl px-4 py-2 ${active ? "bg-primary4" : "bg-neutral11"}`}
            onPress={onPress}
        >
            <Text className="text-white">{label}</Text>
        </TouchableOpacity>
    );
}
