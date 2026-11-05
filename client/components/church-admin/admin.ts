import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { supabase } from "@/supabase";
import { PostAuthor } from "@/components/feed/posts";

// Church admin RPCs (supabase/migrations/20261108120000_church_admin_tools.sql). Every one checks
// that the caller is an admin of that church, so these screens are safe to reach by URL.

export interface ManagedChurch {
    id: number;
    name: string | null;
    formatted_address: string | null;
    member_count: number;
    admin_count: number;
    open_reports: number;
}

export interface ChurchMember extends PostAuthor {
    is_admin: boolean;
}

export interface BannedUser extends PostAuthor {
    banned_at: string;
}

export interface ChurchReport {
    id: number;
    created_at: string;
    target_type: "post" | "comment" | "user";
    target_id: string;
    reason: string;
    status: "open" | "resolved";
    content_snapshot: string | null;
    content_exists: boolean;
    // the post to open: the reported post, or the post a reported comment is on
    post_id: number | null;
    reported_user_id: string | null;
    reported_username: string | null;
    reported_name: string | null;
    reported_imgurl: string | null;
}

type RpcError = { message?: string } | null;

function check(error: RpcError, what: string) {
    if (error) {
        console.error(`Error ${what}:`, error);
        throw error;
    }
}

export const errorMessage = (e: unknown, fallback: string) => (e as { message?: string })?.message || fallback;

export async function fetchManagedChurches(): Promise<ManagedChurch[]> {
    const { data, error } = await supabase.rpc("get_my_managed_churches");
    check(error, "loading managed churches");
    return (data ?? []) as ManagedChurch[];
}

// The churches the signed-in user manages, refreshed whenever the screen is shown.
// null while loading the first time.
export function useManagedChurches() {
    const [churches, setChurches] = useState<ManagedChurch[] | null>(null);
    const [failed, setFailed] = useState(false);
    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            fetchManagedChurches()
                .then((rows) => {
                    if (cancelled) return;
                    setChurches(rows);
                    setFailed(false);
                })
                .catch(() => {
                    if (cancelled) return;
                    setChurches((prev) => prev ?? []);
                    setFailed(true);
                });
            return () => {
                cancelled = true;
            };
        }, [])
    );
    return { churches, failed };
}

export async function fetchMembers(churchId: number): Promise<ChurchMember[]> {
    const { data, error } = await supabase.rpc("get_church_members", { target_church: churchId });
    check(error, "loading members");
    return (data ?? []) as ChurchMember[];
}

export async function fetchBans(churchId: number): Promise<BannedUser[]> {
    const { data, error } = await supabase.rpc("get_church_bans", { target_church: churchId });
    check(error, "loading bans");
    return (data ?? []) as BannedUser[];
}

export async function addAdmin(churchId: number, member: string) {
    const { error } = await supabase.rpc("add_church_admin", { target_church: churchId, member });
    check(error, "adding admin");
}

export async function removeAdmin(churchId: number, member: string) {
    const { error } = await supabase.rpc("remove_church_admin", { target_church: churchId, member });
    check(error, "removing admin");
}

export async function removeMember(member: string) {
    const { error } = await supabase.rpc("remove_church_member", { member });
    check(error, "removing member");
}

export async function banMember(churchId: number, member: string) {
    const { error } = await supabase.rpc("ban_church_member", { target_church: churchId, member });
    check(error, "banning member");
}

export async function unbanMember(churchId: number, member: string) {
    const { error } = await supabase.rpc("unban_church_member", { target_church: churchId, member });
    check(error, "unbanning member");
}

export async function fetchReports(churchId: number, includeResolved: boolean): Promise<ChurchReport[]> {
    const { data, error } = await supabase.rpc("get_church_reports", {
        target_church: churchId,
        include_resolved: includeResolved,
    });
    check(error, "loading reports");
    return (data ?? []) as ChurchReport[];
}

export async function resolveReport(reportId: number, removeContent: boolean) {
    const { error } = await supabase.rpc("resolve_church_report", {
        report_id: reportId,
        remove_content: removeContent,
    });
    check(error, "resolving report");
}
