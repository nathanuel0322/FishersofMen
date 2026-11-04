import { supabase } from "@/supabase";

export interface PostAuthor {
    id: string;
    username: string | null;
    name: string | null;
    imgurl: string | null;
}

export interface Post {
    id: number;
    created_at: string;
    user_id: string;
    church_id: number | string;
    title: string;
    body: string;
    likes: number;
    users: PostAuthor | null;
    // PostgREST embedded count: [{ count: n }]
    comments?: { count: number }[];
}

export interface Comment {
    id: number;
    post_id: number;
    user_id: string;
    content: string;
    created_at: string;
    users: PostAuthor | null;
}

// select for a post with its author and comment count (posts.user_id and comments.post_id are FKs)
export const POST_SELECT = "*, users(id, username, name, imgurl), comments(count)";

export const commentCount = (post: Post) => post.comments?.[0]?.count ?? 0;

export const displayName = (author: PostAuthor | null | undefined) =>
    author?.name || author?.username || "Unknown user";

// post_likes rows drive posts.likes via a database trigger
export async function setPostLiked(postId: number, userId: string, liked: boolean) {
    const { error } = liked
        ? await supabase.from("post_likes").insert({ post_id: postId, user_id: userId })
        : await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
    // 23505: already liked (e.g. double tap on two devices) — the end state is what we wanted
    if (error && error.code !== "23505") return error;
    return null;
}

export async function fetchLikedPostIds(postIds: number[], userId: string) {
    if (postIds.length === 0) return new Set<number>();
    const { data, error } = await supabase
        .from("post_likes")
        .select("post_id")
        .eq("user_id", userId)
        .in("post_id", postIds);
    if (error) console.error("Error fetching likes:", error);
    return new Set<number>((data ?? []).map((row) => row.post_id as number));
}
