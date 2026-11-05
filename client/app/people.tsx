import React, { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import SettingsStackHeader from "@/components/settings/SettingsStackHeader";
import PersonRow, { PillButton } from "@/components/profile/PersonRow";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import { PostAuthor } from "@/components/feed/posts";
import {
    FriendStatus,
    SuggestedPerson,
    fetchPeopleYouMayKnow,
    sendFriendRequest,
    suggestionReason,
} from "@/components/profile/friends";
import { supabase } from "@/supabase";

const SEARCH_DELAY_MS = 300;

export default function FindPeople() {
    const { user } = useContext(AuthContext);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<PostAuthor[]>([]);
    const [searching, setSearching] = useState(false);
    const [suggestions, setSuggestions] = useState<SuggestedPerson[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(true);
    // what happened to suggestions added from this screen, so the button can change in place
    const [added, setAdded] = useState<Record<string, FriendStatus | "sending">>({});

    // friends of friends and members of your church (only accounts you're allowed to see)
    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            fetchPeopleYouMayKnow()
                .then((rows) => {
                    if (cancelled) return;
                    setSuggestions(rows);
                    setAdded({});
                })
                .catch(() => {})
                .finally(() => !cancelled && setLoadingSuggestions(false));
            return () => {
                cancelled = true;
            };
        }, [])
    );

    const addFriend = async (personId: string) => {
        setAdded((prev) => ({ ...prev, [personId]: "sending" }));
        try {
            const status = await sendFriendRequest(personId);
            setAdded((prev) => ({ ...prev, [personId]: status }));
        } catch (e) {
            setAdded(({ [personId]: _, ...rest }) => rest);
            toastError((e as { message?: string })?.message || "Couldn't send the request, please try again.");
        }
    };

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
                />
            </View>
            <ScrollView contentContainerClassName="px-6 pt-4 pb-32 gap-3" keyboardShouldPersistTaps="handled">
                {query.trim().length < 2 ? (
                    <>
                        <Text className="text-secondary6 text-sm uppercase">People you may know</Text>
                        {loadingSuggestions ? (
                            <ActivityIndicator className="mt-8" />
                        ) : suggestions.length === 0 ? (
                            <Text className="text-secondary6 text-center mt-8 px-4">
                                No suggestions yet. Join a church or add a friend to see people you may know.
                            </Text>
                        ) : (
                            suggestions.map((person) => {
                                const state = added[person.id];
                                return (
                                    <PersonRow key={person.id} person={person} subtitle={suggestionReason(person)}>
                                        {state === "sending" ? (
                                            <ActivityIndicator color="white" />
                                        ) : state ? (
                                            <Text className="text-secondary6">
                                                {state === "friends" ? "Friends" : "Requested"}
                                            </Text>
                                        ) : (
                                            <PillButton label="Add" primary onPress={() => addFriend(person.id)} />
                                        )}
                                    </PersonRow>
                                );
                            })
                        )}
                    </>
                ) : searching ? (
                    <ActivityIndicator className="mt-8" />
                ) : results.length === 0 ? (
                    <Text className="text-secondary6 text-center mt-8">No one found.</Text>
                ) : (
                    results.map((person) => <PersonRow key={person.id} person={person} />)
                )}
            </ScrollView>
        </View>
    );
}
