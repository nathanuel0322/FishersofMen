import { supabase } from "@/supabase";

export type FollowStatus = "none" | "pending" | "accepted";
export type ConnectionKind = "followers" | "following" | "friends";

export interface Person {
    id: string;
    username: string;
    name: string | null;
    imgurl: string | null;
    private?: boolean;
}

export interface Suggestion extends Person {
    mutual_friends: number;
    same_church: boolean;
}

export interface FollowRequest {
    created_at: string;
    follower: Person;
}

export async function fetchFollowCounts(profileId: string) {
    const { data, error } = await supabase.rpc("follow_counts", { profile_id: profileId });
    if (error) throw error;
    return { followers: data?.[0]?.followers ?? 0, following: data?.[0]?.following ?? 0 };
}

/** The current user's follow status toward each of the given people. */
export async function fetchFollowStatuses(me: string, ids: string[]) {
    const statuses: Record<string, FollowStatus> = {};
    if (ids.length === 0) return statuses;
    const { data, error } = await supabase
        .from("follows")
        .select("following_id, status")
        .eq("follower_id", me)
        .in("following_id", ids);
    if (error) throw error;
    for (const row of data ?? []) statuses[row.following_id] = row.status as FollowStatus;
    return statuses;
}

/** Follows someone. Returns "pending" when they're private and must approve. */
export async function followPerson(id: string): Promise<FollowStatus> {
    const { data, error } = await supabase.from("follows").insert({ following_id: id }).select("status").single();
    if (error) throw error;
    return data.status as FollowStatus;
}

/** Unfollows, or cancels a pending request. */
export async function unfollowPerson(me: string, id: string) {
    const { error } = await supabase.from("follows").delete().eq("follower_id", me).eq("following_id", id);
    if (error) throw error;
}

export async function fetchConnections(profileId: string, kind: ConnectionKind) {
    const { data, error } = await supabase.rpc("get_connections", { profile_id: profileId, kind });
    if (error) throw error;
    return (data ?? []) as Person[];
}

export async function searchPeople(query: string) {
    const { data, error } = await supabase.rpc("search_people", { query });
    if (error) throw error;
    return (data ?? []) as Person[];
}

export async function fetchSuggestions() {
    const { data, error } = await supabase.rpc("people_you_may_know", { max_results: 20 });
    if (error) throw error;
    return (data ?? []) as Suggestion[];
}

export async function fetchFollowRequests(me: string) {
    const { data, error } = await supabase
        .from("follows")
        .select("created_at, follower:public_profiles!follows_follower_id_fkey(id, username, name, imgurl)")
        .eq("following_id", me)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
    if (error) throw error;
    return ((data ?? []) as unknown as FollowRequest[]).filter((request) => request.follower);
}

export async function countFollowRequests(me: string) {
    const { count, error } = await supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("following_id", me)
        .eq("status", "pending");
    if (error) throw error;
    return count ?? 0;
}

export async function acceptFollowRequest(follower: string) {
    const { error } = await supabase.rpc("accept_follow_request", { follower });
    if (error) throw error;
}

/** Declines a request or removes a follower: both delete their follow row. */
export async function removeFollower(me: string, follower: string) {
    const { error } = await supabase.from("follows").delete().eq("following_id", me).eq("follower_id", follower);
    if (error) throw error;
}
