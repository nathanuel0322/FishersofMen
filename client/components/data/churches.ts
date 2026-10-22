import { supabase } from "@/supabase";
import { Church, ChurchClaim, ChurchEvent, ChurchMember, MemberRole, MemberStatus, Membership } from "../types";
import { check, withProfiles } from "./profiles";

export async function fetchChurch(id: number): Promise<Church | null> {
    const { data, error } = await supabase.from("churches").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data as Church | null;
}

export async function fetchMembership(userId: string): Promise<Membership | null> {
    const { data, error } = await supabase.from("church_members").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data as Membership | null;
}

export async function joinChurch(churchId: number): Promise<MemberStatus> {
    return check(await supabase.rpc("join_church", { cid: churchId })) as MemberStatus;
}

export async function leaveChurch() {
    check(await supabase.rpc("leave_church"));
}

export async function listMembers(churchId: number): Promise<ChurchMember[]> {
    const rows = check(
        await supabase
            .from("church_members")
            .select("*")
            .eq("church_id", churchId)
            .order("created_at", { ascending: true })
    ) as Membership[];
    return withProfiles(rows, "user_id", "profile");
}

export async function countMembers(churchId: number): Promise<number> {
    const { count } = await supabase
        .from("church_members")
        .select("*", { count: "exact", head: true })
        .eq("church_id", churchId)
        .eq("status", "active");
    return count ?? 0;
}

export async function hasOwner(churchId: number): Promise<boolean> {
    const { count } = await supabase
        .from("church_members")
        .select("*", { count: "exact", head: true })
        .eq("church_id", churchId)
        .eq("role", "owner");
    return (count ?? 0) > 0;
}

export async function approveMember(churchId: number, userId: string) {
    check(await supabase.rpc("approve_church_member", { cid: churchId, member: userId }));
}

export async function removeMember(churchId: number, userId: string) {
    check(await supabase.rpc("remove_church_member", { cid: churchId, member: userId }));
}

export async function setMemberRole(churchId: number, userId: string, role: MemberRole) {
    check(await supabase.rpc("set_church_member_role", { cid: churchId, member: userId, new_role: role }));
}

export type ChurchProfileFields = Pick<
    Church,
    "name" | "description" | "denomination" | "service_times" | "website" | "phone" | "email" | "join_policy"
>;

export async function updateChurch(churchId: number, fields: Partial<ChurchProfileFields>): Promise<Church> {
    const rows = check(await supabase.from("churches").update(fields).eq("id", churchId).select("*"));
    // RLS silently filters updates the user isn't allowed to make.
    if (!rows?.length) throw new Error("You don't have permission to edit this church");
    return rows[0] as Church;
}

export async function listEvents(churchId: number, { upcomingOnly = true } = {}): Promise<ChurchEvent[]> {
    let query = supabase.from("church_events").select("*").eq("church_id", churchId);
    // Keep events visible for the rest of the day they started.
    if (upcomingOnly) query = query.gte("starts_at", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString());
    return check(await query.order("starts_at", { ascending: true }).limit(50)) as ChurchEvent[];
}

export async function createEvent(
    event: Pick<ChurchEvent, "church_id" | "title" | "description" | "location" | "starts_at" | "ends_at">
) {
    check(await supabase.from("church_events").insert(event));
}

export async function deleteEvent(id: number) {
    check(await supabase.from("church_events").delete().eq("id", id));
}

export async function submitClaim(churchId: number, userId: string, roleTitle: string, message: string) {
    check(
        await supabase
            .from("church_claims")
            .insert({ church_id: churchId, user_id: userId, role_title: roleTitle, message })
    );
}

export async function fetchMyClaim(churchId: number, userId: string): Promise<ChurchClaim | null> {
    const { data, error } = await supabase
        .from("church_claims")
        .select("*")
        .eq("church_id", churchId)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (error) throw new Error(error.message);
    return data as ChurchClaim | null;
}

export async function listPendingClaims(): Promise<ChurchClaim[]> {
    const rows = check(
        await supabase
            .from("church_claims")
            .select("*, church:churches(*)")
            .eq("status", "pending")
            .order("created_at", { ascending: true })
    ) as ChurchClaim[];
    return withProfiles(rows, "user_id", "profile");
}

export async function reviewClaim(claimId: number, approve: boolean) {
    check(await supabase.rpc("review_church_claim", { claim_id: claimId, approve }));
}

export async function checkIsPlatformAdmin(): Promise<boolean> {
    const { data, error } = await supabase.rpc("is_platform_admin");
    return !error && data === true;
}

export async function setFavorites(userId: string, favorites: number[]) {
    check(await supabase.from("users").update({ favorites }).eq("id", userId));
}

export const roleLabel: Record<MemberRole, string> = { owner: "Owner", admin: "Admin", member: "Member" };
