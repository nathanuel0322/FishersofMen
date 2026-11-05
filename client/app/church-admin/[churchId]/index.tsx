import React from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import { colorSet } from "@/components/GlobalStyles";
import { useManagedChurches } from "@/components/church-admin/admin";

// One church's admin dashboard: counts, then its profile, members and reports
export default function ChurchDashboard() {
    const { churchId: churchIdParam } = useLocalSearchParams<{ churchId: string }>();
    const churchId = Number(churchIdParam);
    const { churches, failed } = useManagedChurches();
    const church = churches?.find((c) => c.id === churchId);

    if (churches === null)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Manage Church" />
                <ActivityIndicator size="large" className="mt-[30vh]" />
            </View>
        );

    if (!church)
        return (
            <View className="flex-1 bg-primary1">
                <SettingsStackHeader currentPage="Manage Church" />
                <Text className="text-white text-xl text-center mt-[30vh] px-8">
                    {failed ? "Couldn't load this church." : "You're not an admin of this church."}
                </Text>
            </View>
        );

    const params = { churchId: church.id };

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Manage Church" />
            <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                <View className="gap-1">
                    <Text className="text-white text-2xl">{church.name || "Unnamed church"}</Text>
                    {church.formatted_address ? (
                        <Text className="text-secondary6 text-sm">{church.formatted_address}</Text>
                    ) : null}
                </View>
                <View className="flex-row gap-3">
                    <Stat value={church.member_count} label={church.member_count === 1 ? "Member" : "Members"} />
                    <Stat value={church.admin_count} label={church.admin_count === 1 ? "Admin" : "Admins"} />
                    <Stat
                        value={church.open_reports}
                        label={church.open_reports === 1 ? "Open report" : "Open reports"}
                        alert={church.open_reports > 0}
                    />
                </View>
                {church.open_reports > 0 && (
                    <Text className="text-secondary6 text-sm">
                        Please review reports within 24 hours. You can remove the content, ban the person, or dismiss
                        the report.
                    </Text>
                )}
                <NavRow
                    icon="create-outline"
                    title="Church profile"
                    subtitle="About, service times, website and phone"
                    onPress={() => router.push({ pathname: "/church-admin/[churchId]/profile", params })}
                />
                <NavRow
                    icon="people-outline"
                    title="Members"
                    subtitle="Admins, removing and banning members"
                    onPress={() => router.push({ pathname: "/church-admin/[churchId]/members", params })}
                />
                <NavRow
                    icon="flag-outline"
                    title="Reports"
                    subtitle="Reported posts and comments in your church"
                    badge={church.open_reports}
                    onPress={() => router.push({ pathname: "/church-admin/[churchId]/reports", params })}
                />
                <NavRow
                    icon="eye-outline"
                    title="View public page"
                    subtitle="See the church the way visitors do"
                    onPress={() => router.push({ pathname: "/(tabs)/church-details", params })}
                />
            </ScrollView>
        </View>
    );
}

function Stat({ value, label, alert = false }: { value: number; label: string; alert?: boolean }) {
    return (
        <View className="flex-1 rounded-2xl p-3 items-center" style={{ backgroundColor: colorSet.neutral11 }}>
            <Text className="text-2xl" style={{ color: alert ? colorSet.red8 : "white" }}>
                {value}
            </Text>
            <Text className="text-secondary6 text-xs text-center">{label}</Text>
        </View>
    );
}

function NavRow({
    icon,
    title,
    subtitle,
    badge,
    onPress,
}: {
    icon: React.ComponentProps<typeof Ionicons>["name"];
    title: string;
    subtitle: string;
    badge?: number;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            className="rounded-2xl p-4 flex-row items-center gap-3"
            style={{ backgroundColor: colorSet.neutral11 }}
            onPress={onPress}
        >
            <Ionicons name={icon} size={24} color="white" />
            <View className="flex-1">
                <Text className="text-white text-lg">{title}</Text>
                <Text className="text-secondary6 text-sm">{subtitle}</Text>
            </View>
            {badge ? (
                <View className="rounded-full px-2 py-0.5 bg-red7">
                    <Text className="text-white text-xs font-semibold">{badge}</Text>
                </View>
            ) : null}
            <Ionicons name="chevron-forward" size={20} color={colorSet.secondary6} />
        </TouchableOpacity>
    );
}
