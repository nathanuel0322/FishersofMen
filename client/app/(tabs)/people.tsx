import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { colorSet, TAB_BAR_CLEARANCE } from "@/components/GlobalStyles";
import { errorMessage, toastError } from "@/components/GlobalFunctions";
import { searchProfiles } from "@/components/data/profiles";
import {
    listBlockedIds,
    listFollowers,
    listFriends,
    listIncomingRequests,
    listMyFollowState,
    respondToRequest,
    suggestFromChurch,
} from "@/components/data/social";
import { FollowStatus, Profile } from "@/components/types";
import UserRow from "@/components/people/UserRow";
import FollowButton from "@/components/people/FollowButton";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";

export default function People() {
    const { user, membership } = useContext(AuthContext);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<Profile[] | null>(null);
    const [searching, setSearching] = useState(false);
    const [requests, setRequests] = useState<Profile[]>([]);
    const [friends, setFriends] = useState<Profile[]>([]);
    const [suggestions, setSuggestions] = useState<Profile[]>([]);
    const [followState, setFollowState] = useState<Map<string, FollowStatus>>(new Map());
    const [followerIds, setFollowerIds] = useState<Set<string>>(new Set());
    const [blocked, setBlocked] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const churchId = membership?.status === "active" ? membership.church_id : null;

    const load = useCallback(async () => {
        if (!user) return;
        try {
            const [incoming, mutual, state, followers, blockedIds, suggested] = await Promise.all([
                listIncomingRequests(user.id),
                listFriends(user.id),
                listMyFollowState(user.id),
                listFollowers(user.id),
                listBlockedIds(user.id),
                churchId ? suggestFromChurch(user.id, churchId) : Promise.resolve([]),
            ]);
            setRequests(incoming);
            setFriends(mutual);
            setFollowState(state);
            setFollowerIds(new Set(followers.map((p) => p.id)));
            setBlocked(blockedIds);
            setSuggestions(suggested);
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user?.id, churchId]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load])
    );

    // Debounced search.
    useEffect(() => {
        if (!user || query.trim().length < 2) {
            setResults(null);
            return;
        }
        setSearching(true);
        const timer = setTimeout(() => {
            searchProfiles(query, [user.id, ...blocked])
                .then(setResults)
                .catch((e) => toastError(errorMessage(e)))
                .finally(() => setSearching(false));
        }, 300);
        return () => clearTimeout(timer);
    }, [query, user?.id, blocked]);

    const respond = async (profile: Profile, accept: boolean) => {
        setRequests((prev) => prev.filter((p) => p.id !== profile.id));
        try {
            await respondToRequest(profile.id, accept);
            if (accept) load();
        } catch (e) {
            toastError(errorMessage(e));
            load();
        }
    };

    const followButton = (profile: Profile) => (
        <FollowButton
            targetId={profile.id}
            status={followState.get(profile.id) ?? "none"}
            followsMe={followerIds.has(profile.id)}
            onChange={(status) =>
                setFollowState((prev) => {
                    const next = new Map(prev);
                    if (status === "none") next.delete(profile.id);
                    else next.set(profile.id, status);
                    return next;
                })
            }
        />
    );

    const section = (title: string, children: React.ReactNode) => (
        <View className="mt-5">
            <Text className="text-white text-lg font-semibold px-4 mb-1">{title}</Text>
            {children}
        </View>
    );

    return (
        <View className="flex-1 bg-primary1">
            <View className="px-4 pt-4 pb-2" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
                <Text className="text-white text-2xl font-bold mb-3">People</Text>
                <View className="flex-row items-center bg-neutral11 rounded-2xl px-4">
                    <Ionicons name="search" size={18} color={colorSet.secondary6} />
                    <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Search by name or username"
                        placeholderTextColor={colorSet.secondary6}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={{ flex: 1, color: "white", fontSize: 16, paddingVertical: 12, paddingHorizontal: 10 }}
                    />
                    {query.length > 0 && (
                        <TouchableOpacity onPress={() => setQuery("")} accessibilityLabel="Clear search">
                            <Ionicons name="close-circle" size={18} color={colorSet.secondary6} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                    paddingBottom: TAB_BAR_CLEARANCE,
                    maxWidth: 720,
                    width: "100%",
                    alignSelf: "center",
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        tintColor="white"
                        onRefresh={() => {
                            setRefreshing(true);
                            load();
                        }}
                    />
                }
            >
                {results !== null || searching ? (
                    searching && !results ? (
                        <ActivityIndicator style={{ marginTop: 24 }} />
                    ) : results && results.length === 0 ? (
                        <EmptyState icon="search" title="No one found" subtitle="Try a different name or username." />
                    ) : (
                        results?.map((p) => <UserRow key={p.id} profile={p} right={followButton(p)} />)
                    )
                ) : loading ? (
                    <ActivityIndicator style={{ marginTop: 24 }} />
                ) : (
                    <>
                        {requests.length > 0 &&
                            section(
                                `Follow requests (${requests.length})`,
                                requests.map((p) => (
                                    <UserRow
                                        key={p.id}
                                        profile={p}
                                        right={
                                            <View className="flex-row gap-2">
                                                <Button small title="Accept" onPress={() => respond(p, true)} />
                                                <Button
                                                    small
                                                    variant="secondary"
                                                    title="Decline"
                                                    onPress={() => respond(p, false)}
                                                />
                                            </View>
                                        }
                                    />
                                ))
                            )}
                        {friends.length > 0 &&
                            section(
                                `Friends (${friends.length})`,
                                friends.map((p) => <UserRow key={p.id} profile={p} />)
                            )}
                        {suggestions.length > 0 &&
                            section(
                                "From your church",
                                suggestions.map((p) => <UserRow key={p.id} profile={p} right={followButton(p)} />)
                            )}
                        {requests.length === 0 && friends.length === 0 && suggestions.length === 0 && (
                            <EmptyState
                                icon="people-outline"
                                title="Find your people"
                                subtitle={
                                    churchId
                                        ? "Search for friends by name or username. When you follow each other, you're friends."
                                        : "Search for friends by name or username, or join a church to meet its members."
                                }
                            />
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
}
