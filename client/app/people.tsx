import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import PersonRow from "@/components/people/PersonRow";
import FollowButton from "@/components/people/FollowButton";
import {
    FollowStatus,
    Person,
    Suggestion,
    fetchFollowStatuses,
    fetchSuggestions,
    searchPeople,
} from "@/components/people/people";

export default function People() {
    const { user } = useContext(AuthContext);
    const [text, setText] = useState("");
    const [results, setResults] = useState<Person[]>([]);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [statuses, setStatuses] = useState<Record<string, FollowStatus>>({});
    const [loading, setLoading] = useState(true);
    const query = text.trim();
    const searching = query.length >= 2;

    const load = async (people: Person[]) => {
        if (!user) return;
        const found = await fetchFollowStatuses(user.id, people.map((person) => person.id));
        setStatuses((current) => ({ ...current, ...found }));
    };

    useEffect(() => {
        (async () => {
            try {
                const list = await fetchSuggestions();
                setSuggestions(list);
                await load(list);
            } catch (error) {
                console.warn(error);
                toastError("Couldn't load suggestions.");
            } finally {
                setLoading(false);
            }
        })();
    }, [user?.id]);

    useEffect(() => {
        if (!searching) return setResults([]);
        let current = true;
        const timer = setTimeout(async () => {
            try {
                const list = await searchPeople(query);
                if (!current) return;
                setResults(list);
                await load(list);
            } catch (error) {
                console.warn(error);
                if (current) toastError("Search failed. Please try again.");
            }
        }, 300);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [query]);

    if (!user) return null;

    const rows: (Person | Suggestion)[] = searching ? results.filter((p) => p.id !== user.id) : suggestions;

    const subtitle = (person: Person | Suggestion) => {
        if (!("mutual_friends" in person)) return undefined;
        if (person.mutual_friends > 0)
            return `${person.mutual_friends} mutual friend${person.mutual_friends === 1 ? "" : "s"}`;
        return person.same_church ? "Goes to your church" : undefined;
    };

    return (
        <View className="flex-1 bg-primary1">
            <Stack.Screen options={{ title: "People" }} />
            <View className="flex-row items-center mx-4 my-3 px-4 h-11 rounded-full bg-neutral11 gap-2">
                <Ionicons name="search" size={18} color={colorSet.secondary6} />
                <TextInput
                    value={text}
                    onChangeText={setText}
                    placeholder="Search by name or username"
                    placeholderTextColor={colorSet.secondary6}
                    autoCapitalize="none"
                    autoCorrect={false}
                    className="flex-1 text-white text-base"
                    accessibilityLabel="Search people"
                />
            </View>
            {loading && !searching ? (
                <ActivityIndicator className="mt-10" color={colorSet.white} />
            ) : (
                <FlatList
                    data={rows}
                    keyExtractor={(person) => person.id}
                    keyboardShouldPersistTaps="handled"
                    ListHeaderComponent={
                        !searching && rows.length > 0 ? (
                            <Text className="text-secondary6 font-semibold uppercase text-xs tracking-wider px-5 pb-2">
                                People you may know
                            </Text>
                        ) : undefined
                    }
                    renderItem={({ item }) => (
                        <PersonRow
                            person={item}
                            subtitle={subtitle(item)}
                            trailing={<FollowButton userId={item.id} status={statuses[item.id] ?? "none"} />}
                        />
                    )}
                    ListEmptyComponent={
                        <Text className="text-secondary6 text-center mt-10 px-8">
                            {searching ? "No one found." : "Search for people by name or username."}
                        </Text>
                    }
                />
            )}
        </View>
    );
}
