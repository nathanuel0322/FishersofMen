import React from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import { colorSet } from "@/components/GlobalStyles";
import { useManagedChurches } from "@/components/church-admin/admin";

// Entry to the admin area, from Settings > Churches you manage
export default function ManagedChurches() {
    const { churches, failed } = useManagedChurches();

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Churches You Manage" />
            {churches === null ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : churches.length === 0 ? (
                <Text className="text-white text-xl text-center mt-[30vh] px-8">
                    {failed ? "Couldn't load your churches." : "You don't manage any churches."}
                </Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-3">
                    {churches.map((church) => (
                        <TouchableOpacity
                            key={church.id}
                            className="rounded-2xl p-4 flex-row items-center gap-3"
                            style={{ backgroundColor: colorSet.neutral11 }}
                            onPress={() =>
                                router.push({ pathname: "/church-admin/[churchId]", params: { churchId: church.id } })
                            }
                        >
                            <View className="flex-1 gap-1">
                                <Text className="text-white text-lg" numberOfLines={1}>
                                    {church.name || "Unnamed church"}
                                </Text>
                                <Text className="text-secondary6 text-sm">
                                    {church.member_count} member{church.member_count === 1 ? "" : "s"}
                                    {church.open_reports > 0
                                        ? ` · ${church.open_reports} open report${church.open_reports === 1 ? "" : "s"}`
                                        : ""}
                                </Text>
                            </View>
                            {church.open_reports > 0 && <View className="w-3 h-3 rounded-full bg-red7" />}
                            <Ionicons name="chevron-forward" size={20} color={colorSet.secondary6} />
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
