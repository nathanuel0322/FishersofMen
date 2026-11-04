import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import { supabase } from "@/supabase";

interface BlockedUser {
    id: string;
    username: string | null;
    name: string | null;
    imgurl: string | null;
}

// users.blocked holds the ids of the users this user has blocked
export default function BlockedAccounts() {
    const { user, setUser } = useContext(AuthContext);
    const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [unblocking, setUnblocking] = useState<string | null>(null);

    useEffect(() => {
        if (!user) return;
        (async () => {
            const { data: me, error } = await supabase.rpc("get_my_user");
            if (error || !me) {
                console.error("Error fetching blocked list:", error);
                toastError("Couldn't load blocked accounts.");
                setLoading(false);
                return;
            }
            const ids: string[] = me.blocked ?? [];
            if (ids.length === 0) {
                setBlockedUsers([]);
                setLoading(false);
                return;
            }
            const { data: rows, error: rowsError } = await supabase
                .from("users")
                .select("id, username, name, imgurl")
                .in("id", ids);
            if (rowsError) {
                console.error("Error fetching blocked users:", rowsError);
                toastError("Couldn't load blocked accounts.");
            } else setBlockedUsers(rows ?? []);
            setLoading(false);
        })();
        // only on open; unblocking updates the list locally
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const unblock = async (blockedId: string) => {
        if (!user || unblocking) return;
        setUnblocking(blockedId);
        const { error } = await supabase.rpc("unblock_user", { target: blockedId });
        setUnblocking(null);
        if (error) {
            console.error("Error unblocking user:", error);
            toastError("Couldn't unblock, please try again.");
            return;
        }
        setBlockedUsers((prev) => prev.filter((u) => u.id !== blockedId));
        setUser((prev) => (prev ? { ...prev, blocked: (prev.blocked ?? []).filter((id) => id !== blockedId) } : prev));
    };

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Blocked Accounts" hideRightButton={true} />
            {loading ? (
                <ActivityIndicator size="large" className="mt-[30vh]" />
            ) : blockedUsers.length === 0 ? (
                <Text className="text-white text-xl text-center mt-[30vh]">No blocked accounts</Text>
            ) : (
                <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-4">
                    {blockedUsers.map((blocked) => (
                        <View key={blocked.id} className="flex-row items-center gap-4">
                            <Image
                                source={
                                    blocked.imgurl
                                        ? { uri: blocked.imgurl }
                                        : require("../../../../assets/images/blankpfp.png")
                                }
                                className="w-12 h-12 rounded-xl"
                            />
                            <View className="flex-1">
                                <Text className="text-white text-base" numberOfLines={1}>
                                    {blocked.name || blocked.username || "Unknown user"}
                                </Text>
                                {blocked.username && blocked.name ? (
                                    <Text className="text-secondary6 text-sm" numberOfLines={1}>
                                        @{blocked.username}
                                    </Text>
                                ) : null}
                            </View>
                            <TouchableOpacity
                                onPress={() => unblock(blocked.id)}
                                disabled={unblocking !== null}
                                className="rounded-2xl px-4 py-2 items-center justify-center min-w-[90px]"
                                style={{ backgroundColor: colorSet.neutral11 }}
                            >
                                {unblocking === blocked.id ? (
                                    <ActivityIndicator color="white" />
                                ) : (
                                    <Text className="text-white text-sm">Unblock</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
