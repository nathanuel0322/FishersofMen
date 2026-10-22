import { supabase } from "@/supabase";
import { ChatMessage, FeedPost, PostComment } from "../types";
import { check, withProfiles } from "./profiles";

export const FEED_PAGE_SIZE = 15;

export type FeedSort = "New" | "Top";

export async function fetchFeed(churchId: number | string, sort: FeedSort, page = 0): Promise<FeedPost[]> {
    let query = supabase.from("feed_posts").select("*").eq("church_id", churchId).order("pinned", { ascending: false });
    if (sort === "Top") {
        // "Top" ranks the last 30 days by likes so old posts don't stay on top forever.
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte("created_at", since).order("like_count", { ascending: false });
    }
    const from = page * FEED_PAGE_SIZE;
    const rows = check(
        await query.order("created_at", { ascending: false }).range(from, from + FEED_PAGE_SIZE - 1)
    ) as FeedPost[];
    return withProfiles(rows);
}

export async function fetchUserPosts(userId: string, limit = 30): Promise<FeedPost[]> {
    const rows = check(
        await supabase
            .from("feed_posts")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(limit)
    ) as FeedPost[];
    return withProfiles(rows);
}

export async function fetchPost(id: number): Promise<FeedPost | null> {
    const { data, error } = await supabase.from("feed_posts").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return (await withProfiles([data as FeedPost]))[0];
}

export async function createPost(post: {
    user_id: string;
    church_id: number;
    title: string;
    body: string;
    is_announcement: boolean;
}) {
    check(await supabase.from("posts").insert({ ...post, pinned: post.is_announcement }));
}

export async function deletePost(id: number) {
    check(await supabase.from("posts").delete().eq("id", id));
}

export async function setPinned(id: number, pinned: boolean) {
    check(await supabase.from("posts").update({ pinned }).eq("id", id));
}

export async function setLiked(postId: number, userId: string, liked: boolean) {
    if (liked) check(await supabase.from("post_likes").insert({ post_id: postId, user_id: userId }));
    else check(await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId));
}

export async function fetchComments(postId: number): Promise<PostComment[]> {
    const rows = check(
        await supabase.from("post_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true })
    ) as PostComment[];
    return withProfiles(rows);
}

export async function addComment(postId: number, userId: string, body: string) {
    check(await supabase.from("post_comments").insert({ post_id: postId, user_id: userId, body }));
}

export async function deleteComment(id: number) {
    check(await supabase.from("post_comments").delete().eq("id", id));
}

export const CHAT_PAGE_SIZE = 40;

// Newest first; pass the oldest loaded id to page backwards.
export async function fetchMessages(churchId: number, beforeId?: number): Promise<ChatMessage[]> {
    let query = supabase.from("church_messages").select("*").eq("church_id", churchId);
    if (beforeId) query = query.lt("id", beforeId);
    const rows = check(await query.order("id", { ascending: false }).limit(CHAT_PAGE_SIZE)) as ChatMessage[];
    return withProfiles(rows);
}

export async function sendMessage(churchId: number, userId: string, body: string) {
    check(await supabase.from("church_messages").insert({ church_id: churchId, user_id: userId, body }));
}

export async function deleteMessage(id: number) {
    check(await supabase.from("church_messages").delete().eq("id", id));
}
