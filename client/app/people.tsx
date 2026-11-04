import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import Avatar from "@/components/Avatar";
import { colorSet } from "@/components/GlobalStyles";
import { PostAuthor } from "@/components/feed/posts";
import { supabase } from "@/supabase";

const SEARCH_DELAY_MS = 300;

export default function FindPeople() {
    const { user } = useContext(AuthContext);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<PostAuthor[]>([]);
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        // strip characters that have meaning in PostgREST filters / LIKE patterns
        const term = query.trim().replace(/[%_,()*\\]/g, "");
        if (term.length < 2 || !user) {
            setResults([]);
            setSearching(false);
            return;
        }
        setSearching(true);
        let cancelled = false;
        const timer = setTimeout(async () => {
            const { data, error } = await supabase
                .from("users")
                .select("id, username, name, imgurl")
                .or(`username.ilike.%${term}%,name.ilike.%${term}%`)
                .neq("id", user.id)
                .limit(25);
            if (cancelled) return;
            if (error) console.error("Error searching users:", error);
            setResults(((data ?? []) as PostAuthor[]).filter((u) => !user.blocked?.includes(u.id)));
            setSearching(false);
        }, SEARCH_DELAY_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, user]);

    return (
        <View className="flex-1 bg-primary1">
            <SettingsStackHeader currentPage="Find People" />
            <View className="px-6 pt-4">
                <TextInput
                    className="rounded-xl px-4 py-3 text-white text-base"
                    style={{ backgroundColor: colorSet.neutral11 }}
                    placeholder="Search by username or name"
                    placeholderTextColor="#808080"
                    value={query}
                    onChangeText={setQuery}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoFocus
                />
            </View>
            <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-3" keyboardShouldPersistTaps="handled">
                {searching ? (
                    <ActivityIndicator className="mt-8" />
                ) : query.trim().length >= 2 && results.length === 0 ? (
                    <Text className="text-secondary6 text-center mt-8">No one found.</Text>
                ) : (
                    results.map((person) => (
                        <TouchableOpacity
                            key={person.id}
                            className="flex-row items-center gap-4"
                            onPress={() => router.push({ pathname: "/user/[userId]", params: { userId: person.id } })}
                        >
                            <Avatar uri={person.imgurl} size={48} radius={12} />
                            <View className="flex-1">
                                <Text className="text-white text-base" numberOfLines={1}>
                                    {person.name || person.username}
                                </Text>
                                {person.username && (
                                    <Text className="text-secondary6 text-sm" numberOfLines={1}>
                                        @{person.username}
                                    </Text>
                                )}
                            </View>
                        </TouchableOpacity>
                    ))
                )}
            </ScrollView>
        </View>
    );
}
