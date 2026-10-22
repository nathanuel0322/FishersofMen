import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { confirmAction, errorMessage, toastError } from "@/components/GlobalFunctions";
import { displayName } from "@/components/data/profiles";
import { listFollowers, listFollowing, listMyFollowState, removeFollower } from "@/components/data/social";
import { FollowStatus, Profile } from "@/components/types";
import ScreenHeader from "@/components/ui/ScreenHeader";
import Segmented from "@/components/ui/Segmented";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import UserRow from "@/components/people/UserRow";
import FollowButton from "@/components/people/FollowButton";

type Tab = "followers" | "following";

export default function Connections() {
    const params = useLocalSearchParams<{ id: string; tab?: Tab }>();
    const { user } = useContext(AuthContext);
    const [tab, setTab] = useState<Tab>(params.tab === "following" ? "following" : "followers");
    const [people, setPeople] = useState<Profile[] | null>(null);
    const [myState, setMyState] = useState<Map<string, FollowStatus>>(new Map());
    const isMe = params.id === user?.id;

    const load = useCallback(async () => {
        if (!user) return;
        setPeople(null);
        try {
            const [list, state] = await Promise.all([
                tab === "followers" ? listFollowers(params.id) : listFollowing(params.id),
                listMyFollowState(user.id),
            ]);
            setPeople(list);
            setMyState(state);
        } catch (e) {
            toastError(errorMessage(e));
            setPeople([]);
        }
    }, [tab, params.id, user?.id]);

    useEffect(() => {
        load();
    }, [load]);

    const remove = async (profile: Profile) => {
        if (!user) return;
        if (
            !(await confirmAction(`Remove ${displayName(profile)}?`, "They won't be notified.", {
                confirmText: "Remove",
            }))
        )
            return;
        try {
            await removeFollower(user.id, profile.id);
            setPeople((prev) => prev?.filter((p) => p.id !== profile.id) ?? null);
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    return (
        <View className="flex-1 bg-primary1">
            <ScreenHeader title={tab === "followers" ? "Followers" : "Following"} />
            <View className="px-4 pb-2" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
                <Segmented
                    options={["followers", "following"] as const}
                    labels={{ followers: "Followers", following: "Following" }}
                    value={tab}
                    onChange={setTab}
                />
            </View>
            {!people ? (
                <ActivityIndicator size="large" style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={people}
                    keyExtractor={(p) => p.id}
                    contentContainerStyle={{ paddingBottom: 40, maxWidth: 720, width: "100%", alignSelf: "center" }}
                    ListEmptyComponent={
                        <EmptyState
                            icon="people-outline"
                            title={tab === "followers" ? "No followers yet" : "Not following anyone yet"}
                        />
                    }
                    renderItem={({ item }) => (
                        <UserRow
                            profile={item}
                            right={
                                isMe && tab === "followers" ? (
                                    <Button small variant="secondary" title="Remove" onPress={() => remove(item)} />
                                ) : (
                                    <FollowButton targetId={item.id} status={myState.get(item.id) ?? "none"} />
                                )
                            }
                        />
                    )}
                />
            )}
        </View>
    );
}
