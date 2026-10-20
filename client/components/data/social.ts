import { supabase } from "@/supabase";
import { FollowStatus, Profile, ReportTarget } from "../types";
import { check, fetchProfiles } from "./profiles";

export async function getFollowStatus(me: string, other: string): Promise<FollowStatus> {
    const { data, error } = await supabase
        .from("follows")
        .select("status")
        .eq("follower_id", me)
        .eq("following_id", other)
        .maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.status as FollowStatus) ?? "none";
}

// Returns the resulting status: private accounts produce a pending request.
export async function follow(me: string, other: string): Promise<FollowStatus> {
    const { data, error } = await supabase
        .from("follows")
        .insert({ follower_id: me, following_id: other })
        .select("status")
        .single();
    if (error) throw new Error(error.message);
    return data.status as FollowStatus;
}

export async function unfollow(me: string, other: string) {
    check(await supabase.from("follows").delete().eq("follower_id", me).eq("following_id", other));
}

export async function removeFollower(me: string, follower: string) {
    check(await supabase.from("follows").delete().eq("follower_id", follower).eq("following_id", me));
}

export async function respondToRequest(follower: string, accept: boolean) {
    check(await supabase.rpc("respond_follow_request", { follower, accept }));
}

export async function getFollowCounts(userId: string) {
    const [followers, following] = await Promise.all([
        supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("following_id", userId)
            .eq("status", "accepted"),
        supabase
            .from("follows")
            .select("*", { count: "exact", head: true })
            .eq("follower_id", userId)
            .eq("status", "accepted"),
    ]);
    return { followers: followers.count ?? 0, following: following.count ?? 0 };
}

async function profilesFor(ids: string[]): Promise<Profile[]> {
    const map = await fetchProfiles(ids);
    return ids.map((id) => map.get(id)).filter((p): p is Profile => !!p);
}

export async function listFollowers(userId: string): Promise<Profile[]> {
    const rows = check(
        await supabase
            .from("follows")
            .select("follower_id")
            .eq("following_id", userId)
            .eq("status", "accepted")
            .order("created_at", { ascending: false })
    );
    return profilesFor(rows.map((r) => r.follower_id));
}

export async function listFollowing(userId: string): Promise<Profile[]> {
    const rows = check(
        await supabase
            .from("follows")
            .select("following_id")
            .eq("follower_id", userId)
            .eq("status", "accepted")
            .order("created_at", { ascending: false })
    );
    return profilesFor(rows.map((r) => r.following_id));
}

export async function listIncomingRequests(me: string): Promise<Profile[]> {
    const rows = check(
        await supabase
            .from("follows")
            .select("follower_id")
            .eq("following_id", me)
            .eq("status", "pending")
            .order("created_at", { ascending: false })
    );
    return profilesFor(rows.map((r) => r.follower_id));
}

// Friends are people who follow each other.
export async function listFriends(me: string): Promise<Profile[]> {
    const [following, followers] = await Promise.all([
        supabase.from("follows").select("following_id").eq("follower_id", me).eq("status", "accepted"),
        supabase.from("follows").select("follower_id").eq("following_id", me).eq("status", "accepted"),
    ]);
    const followerIds = new Set(check(followers).map((r) => r.follower_id));
    const mutual = check(following)
        .map((r) => r.following_id)
        .filter((id) => followerIds.has(id));
    return profilesFor(mutual);
}

// Ids I follow (accepted or pending), for marking search results and suggestions.
export async function listMyFollowState(me: string): Promise<Map<string, FollowStatus>> {
    const rows = check(await supabase.from("follows").select("following_id,status").eq("follower_id", me));
    return new Map(rows.map((r) => [r.following_id as string, r.status as FollowStatus]));
}

// Active members of my church I don't follow yet.
export async function suggestFromChurch(me: string, churchId: number, limit = 15): Promise<Profile[]> {
    const [members, state, blocked] = await Promise.all([
        supabase
            .from("church_members")
            .select("user_id")
            .eq("church_id", churchId)
            .eq("status", "active")
            .neq("user_id", me)
            .limit(100),
        listMyFollowState(me),
        listBlockedIds(me),
    ]);
    const ids = check(members)
        .map((r) => r.user_id as string)
        .filter((id) => !state.has(id) && !blocked.includes(id))
        .slice(0, limit);
    return profilesFor(ids);
}

export async function listBlockedIds(me: string): Promise<string[]> {
    const rows = check(await supabase.from("blocks").select("blocked_id").eq("blocker_id", me));
    return rows.map((r) => r.blocked_id);
}

export async function listBlocked(me: string): Promise<Profile[]> {
    return profilesFor(await listBlockedIds(me));
}

export async function isBlocked(me: string, other: string): Promise<boolean> {
    return (await listBlockedIds(me)).includes(other);
}

export async function block(me: string, other: string) {
    check(await supabase.from("blocks").insert({ blocker_id: me, blocked_id: other }));
}

export async function unblock(me: string, other: string) {
    check(await supabase.from("blocks").delete().eq("blocker_id", me).eq("blocked_id", other));
}

export async function report(reporterId: string, targetType: ReportTarget, targetId: string | number, reason: string) {
    check(
        await supabase
            .from("reports")
            .insert({ reporter_id: reporterId, target_type: targetType, target_id: String(targetId), reason })
    );
}
