import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { Stack } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet } from "@/components/GlobalStyles";
import { toastError, toastSuccess } from "@/components/GlobalFunctions";
import PersonRow from "@/components/people/PersonRow";
import { FollowRequest, acceptFollowRequest, fetchFollowRequests, removeFollower } from "@/components/people/people";

export default function FollowRequests() {
    const { user } = useContext(AuthContext);
    const [requests, setRequests] = useState<FollowRequest[] | null>(null);

    useEffect(() => {
        if (!user) return;
        fetchFollowRequests(user.id)
            .then(setRequests)
            .catch((error) => {
                console.warn(error);
                toastError("Couldn't load your requests.");
                setRequests([]);
            });
    }, [user?.id]);

    if (!user) return null;

    const respond = async (request: FollowRequest, accept: boolean) => {
        try {
            if (accept) await acceptFollowRequest(request.follower.id);
            else await removeFollower(user.id, request.follower.id);
            setRequests((list) => list?.filter((r) => r.follower.id !== request.follower.id) ?? null);
            if (accept) toastSuccess(`@${request.follower.username} now follows you.`);
        } catch (error) {
            console.warn(error);
            toastError("Couldn't update this request.");
        }
    };

    return (
        <View className="flex-1 bg-primary1">
            <Stack.Screen options={{ title: "Follow Requests" }} />
            {requests === null ? (
                <ActivityIndicator className="mt-10" color={colorSet.white} />
            ) : (
                <FlatList
                    data={requests}
                    keyExtractor={(request) => request.follower.id}
                    renderItem={({ item }) => (
                        <PersonRow
                            person={item.follower}
                            trailing={
                                <View className="flex-row gap-2">
                                    <TouchableOpacity
                                        onPress={() => respond(item, true)}
                                        accessibilityLabel={`Accept @${item.follower.username}`}
                                        className="h-9 px-4 rounded-full items-center justify-center bg-primary4"
                                    >
                                        <Text className="text-white font-semibold">Accept</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => respond(item, false)}
                                        accessibilityLabel={`Decline @${item.follower.username}`}
                                        className="h-9 px-4 rounded-full items-center justify-center bg-neutral11"
                                    >
                                        <Text className="text-white font-semibold">Decline</Text>
                                    </TouchableOpacity>
                                </View>
                            }
                        />
                    )}
                    ListEmptyComponent={<Text className="text-secondary6 text-center mt-10 px-8">No pending requests.</Text>}
                />
            )}
        </View>
    );
}
