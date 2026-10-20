import { supabase } from "@/supabase";
import { Profile } from "../types";

export const PROFILE_COLUMNS = "id,username,name,imgurl,coverurl,bio,private,church_id";

// Throws a plain Error so screens can show `e.message` in a toast.
export function check<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
    if (error) throw new Error(error.message);
    return data as T;
}

export async function fetchProfile(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from("users").select(PROFILE_COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data as Profile | null;
}

export async function fetchProfiles(ids: string[]): Promise<Map<string, Profile>> {
    const unique = [...new Set(ids)].filter(Boolean);
    const map = new Map<string, Profile>();
    if (!unique.length) return map;
    const rows = check(await supabase.from("users").select(PROFILE_COLUMNS).in("id", unique)) as Profile[];
    rows.forEach((p) => map.set(p.id, p));
    return map;
}

// Adds an `author` (or other key) to rows that reference a user id.
export async function withProfiles<T extends Record<string, any>, K extends string = "author">(
    rows: T[],
    idKey: keyof T = "user_id",
    as: K = "author" as K
): Promise<(T & { [P in K]?: Profile })[]> {
    const profiles = await fetchProfiles(rows.map((r) => r[idKey] as string));
    return rows.map((r) => ({ ...r, [as]: profiles.get(r[idKey] as string) }));
}

export async function searchProfiles(query: string, excludeIds: string[] = []): Promise<Profile[]> {
    const q = query.trim().replace(/[%,()]/g, "");
    if (!q) return [];
    const rows = check(
        await supabase.from("users").select(PROFILE_COLUMNS).or(`username.ilike.%${q}%,name.ilike.%${q}%`).limit(25)
    ) as Profile[];
    return rows.filter((p) => !excludeIds.includes(p.id));
}

export async function isUsernameTaken(username: string, exceptId?: string): Promise<boolean> {
    let query = supabase.from("users").select("id").ilike("username", username.trim());
    if (exceptId) query = query.neq("id", exceptId);
    const { data, error } = await query.limit(1);
    // If the check itself fails, let the database's unique index be the judge.
    if (error) return false;
    return (data ?? []).length > 0;
}

export async function updateProfile(id: string, fields: Partial<Pick<Profile, "name" | "username" | "bio">>) {
    check(await supabase.from("users").update(fields).eq("id", id));
}

export const displayName = (p?: Pick<Profile, "name" | "username"> | null) =>
    p?.name?.trim() || p?.username || "Unknown";

export const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,24}$/;
