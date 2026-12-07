import { supabase } from "@/supabase";

export interface ChurchEvent {
    id: number;
    church_id: number;
    title: string;
    description: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string | null;
}

export const EVENT_FIELDS = "id, church_id, title, description, location, starts_at, ends_at";

/** Upcoming events, soonest first. */
export async function getUpcomingEvents(churchId: number, limit = 5) {
    const { data, error } = await supabase
        .from("church_events")
        .select(EVENT_FIELDS)
        .eq("church_id", churchId)
        .gte("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(limit);
    if (error) throw error;
    return data as ChurchEvent[];
}

export async function createEvent(
    churchId: number,
    event: { title: string; startsAt: Date; location?: string; description?: string }
) {
    const { error } = await supabase.from("church_events").insert({
        church_id: churchId,
        title: event.title,
        starts_at: event.startsAt.toISOString(),
        location: event.location || null,
        description: event.description || null,
    });
    if (error) throw error;
}

export async function deleteEvent(eventId: number) {
    const { error } = await supabase.from("church_events").delete().eq("id", eventId);
    if (error) throw error;
}

/** Parses local-time "YYYY-MM-DD" and "HH:MM" inputs; null if either is malformed or not a real moment. */
export function parseLocalDateTime(date: string, time: string): Date | null {
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
    const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
    if (!d || !t) return null;
    const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
    const result = new Date(year, month - 1, day, hour, minute);
    const valid =
        result.getFullYear() === year &&
        result.getMonth() === month - 1 &&
        result.getDate() === day &&
        hour < 24 &&
        minute < 60;
    return valid ? result : null;
}
