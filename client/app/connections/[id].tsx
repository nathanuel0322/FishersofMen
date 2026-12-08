import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError } from "@/components/GlobalFunctions";
import PersonRow from "@/components/people/PersonRow";
import FollowButton from "@/components/people/FollowButton";
import {
    ConnectionKind,
    FollowStatus,
    Person,
    fetchConnections,
    fetchFollowStatuses,
    removeFollower,
} from "@/components/people/people";

const tabs: { kind: ConnectionKind; label: string }[] = [
    { kind: "followers", label: "Followers" },
    { kind: "following", label: "Following" },
    { kind: "friends", label: "Friends" },
];

export default function Connections() {
    const { id, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: string }>();
    const { user } = useContext(AuthContext);
    const [kind, setKind] = useState<ConnectionKind>(tabs.some((tab) => tab.kind === kindParam) ? (kindParam as ConnectionKind) : "followers");
    const [people, setPeople] = useState<Person[] | null>(null);
    const [statuses, setStatuses] = useState<Record<string, FollowStatus>>({});

    useEffect(() => {
        if (!user) return;
        let current = true;
        setPeople(null);
        (async () => {
            try {
                const list = await fetchConnections(id, kind);
                const found = await fetchFollowStatuses(user.id, list.map((person) => person.id));
                if (!current) return;
                setStatuses(found);
                setPeople(list);
            } catch (error) {
                console.warn(error);
                if (!current) return;
                toastError("Couldn't load this list.");
                setPeople([]);
            }
        })();
        return () => {
            current = false;
        };
    }, [id, kind, user?.id]);

    if (!user) return null;
    const mine = id === user.id;

    const remove = async (person: Person) => {
        try {
            await removeFollower(user.id, person.id);
            setPeople((list) => list?.filter((p) => p.id !== person.id) ?? null);
        } catch (error) {
            console.warn(error);
            toastError("Couldn't remove this follower.");
        }
    };

    const trailing = (person: Person) => {
        if (person.id === user.id) return null;
        if (mine && kind === "followers") {
            return (
                <TouchableOpacity
                    onPress={() => remove(person)}
                    accessibilityLabel={`Remove @${person.username}`}
                    className="h-9 px-4 rounded-full items-center justify-center bg-neutral11"
                >
                    <Text className="text-white font-semibold">Remove</Text>
                </TouchableOpacity>
            );
        }
        return <FollowButton userId={person.id} status={statuses[person.id] ?? "none"} />;
    };

    const empty = { followers: "No followers yet.", following: "Not following anyone yet.", friends: "No friends yet." }[kind];

    return (
        <View className="flex-1 bg-primary1">
            <Stack.Screen options={{ title: "Connections" }} />
            <View className="flex-row mx-4 my-3 rounded-full bg-neutral11 p-1">
                {tabs.map((tab) => (
                    <TouchableOpacity
                        key={tab.kind}
                        onPress={() => setKind(tab.kind)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: kind === tab.kind }}
                        style={kind === tab.kind ? { backgroundColor: colorSet.primary4 } : undefined}
                        className="flex-1 items-center py-2 rounded-full"
                    >
                        <Text className="text-white font-semibold">{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            {people === null ? (
                <ActivityIndicator className="mt-10" color={colorSet.white} />
            ) : (
                <FlatList
                    data={people}
                    keyExtractor={(person) => person.id}
                    renderItem={({ item }) => <PersonRow person={item} trailing={trailing(item)} />}
                    ListEmptyComponent={<Text className="text-secondary6 text-center mt-10 px-8">{empty}</Text>}
                />
            )}
        </View>
    );
}
