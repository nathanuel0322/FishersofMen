import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { supabase } from "@/supabase";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import Avatar from "@/components/Avatar";
import { Author } from "@/components/feed/posts";

export default function BlockedAccounts() {
    const { user } = useContext(AuthContext);
    const [blocked, setBlocked] = useState<Author[] | null>(null);

    useEffect(() => {
        if (!user) return;
        supabase
            .from("blocks")
            .select("blocked:public_profiles!blocks_blocked_id_fkey(id, username, name, imgurl)")
            .eq("blocker_id", user.id)
            .order("created_at", { ascending: false })
            .then(({ data, error }) => {
                if (error) {
                    toastError("Couldn't load blocked accounts.");
                    setBlocked([]);
                } else setBlocked((data as unknown as { blocked: Author }[]).map((row) => row.blocked));
            });
    }, [user?.id]);

    const unblock = async (account: Author) => {
        const { error } = await supabase.from("blocks").delete().eq("blocker_id", user!.id).eq("blocked_id", account.id);
        if (error) return toastError("Couldn't unblock this user.");
        setBlocked((current) => current?.filter((a) => a.id !== account.id) ?? null);
    };

    if (!blocked)
        return (
            <View className="flex-1 items-center justify-center bg-primary1">
                <ActivityIndicator color={colorSet.white} />
            </View>
        );

    return (
        <FlatList
            className="bg-primary1"
            data={blocked}
            keyExtractor={(account) => account.id}
            ListEmptyComponent={<Text className="text-secondary6 text-center text-base mt-24">No blocked accounts</Text>}
            renderItem={({ item }) => (
                <View className="flex-row items-center px-5 py-3 gap-3 border-b border-neutral11">
                    <Avatar uri={item.imgurl} size={44} />
                    <View className="flex-1">
                        {!!item.name && <Text className="text-white text-base">{item.name}</Text>}
                        <Text className="text-secondary6">@{item.username}</Text>
                    </View>
                    <TouchableOpacity onPress={() => unblock(item)} className="px-4 py-2 rounded-xl bg-neutral11">
                        <Text className="text-white">Unblock</Text>
                    </TouchableOpacity>
                </View>
            )}
        />
    );
}
