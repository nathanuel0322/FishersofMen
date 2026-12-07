import { supabase } from "@/supabase";

export type ChurchRole = "owner" | "admin";

export interface ChurchMember {
    id: string;
    username: string;
    name: string | null;
    imgurl: string | null;
    role: ChurchRole | null;
    is_member: boolean;
}

export interface BannedUser {
    id: string;
    username: string;
    name: string | null;
    imgurl: string | null;
    banned_at: string;
}

/** Postgres messages from these functions are written to be shown to people, so they pass through as-is. */
async function call(fn: string, args: Record<string, unknown>) {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
}

export async function getChurchMembers(churchId: number) {
    return ((await call("get_church_members", { target_church_id: churchId })) ?? []) as ChurchMember[];
}

export async function getChurchBans(churchId: number) {
    return ((await call("get_church_bans", { target_church_id: churchId })) ?? []) as BannedUser[];
}

export const addChurchAdmin = (churchId: number, member: string) =>
    call("add_church_admin", { target_church_id: churchId, member });

export const removeChurchAdmin = (churchId: number, member: string) =>
    call("remove_church_admin", { target_church_id: churchId, member });

export const transferChurchOwnership = (churchId: number, newOwner: string) =>
    call("transfer_church_ownership", { target_church_id: churchId, new_owner: newOwner });

export const removeChurchMember = (churchId: number, member: string) =>
    call("remove_church_member", { target_church_id: churchId, member });

export const banChurchMember = (churchId: number, member: string) =>
    call("ban_church_member", { target_church_id: churchId, member });

export const unbanChurchMember = (churchId: number, member: string) =>
    call("unban_church_member", { target_church_id: churchId, member });
