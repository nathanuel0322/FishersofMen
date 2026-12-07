import { Alert } from "react-native";
import { supabase } from "@/supabase";
import { toastError, toastSuccess } from "../GlobalFunctions";

export interface Author {
    id: string;
    username: string;
    name: string | null;
    imgurl: string | null;
}

export interface Post {
    id: number;
    created_at: string;
    user_id: string;
    church_id: number;
    title: string;
    body: string;
    author: Author | null;
    like_count: number;
    comment_count: number;
    liked: boolean;
    pinned: boolean;
}

export interface Comment {
    id: number;
    created_at: string;
    post_id: number;
    user_id: string;
    content: string;
    author: Author | null;
}

/** Embeds the author; the foreign key is named because likes also link posts to users. */
export const authorFields = (table: "posts" | "comments") =>
    `author:public_profiles!${table}_user_id_fkey(id, username, name, imgurl)`;

type PostRow = Omit<Post, "like_count" | "comment_count" | "liked"> & {
    post_likes: { count: number }[];
    comments: { count: number }[];
};

/** Loads posts with their author, like and comment counts, and whether the current user liked each. */
export async function fetchPosts(userId: string, filter: { churchId: number } | { postId: number }) {
    let query = supabase
        .from("posts")
        .select(`id, created_at, user_id, church_id, title, body, pinned, ${authorFields("posts")}, post_likes(count), comments(count)`)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50);
    query = "churchId" in filter ? query.eq("church_id", filter.churchId) : query.eq("id", filter.postId);
    const { data, error } = await query;
    if (error) throw error;
    const rows = data as unknown as PostRow[];

    const { data: likes, error: likesError } = await supabase
        .from("post_likes")
        .select("post_id")
        .eq("user_id", userId)
        .in(
            "post_id",
            rows.map((row) => row.id)
        );
    if (likesError) throw likesError;
    const likedIds = new Set(likes.map((like) => like.post_id));

    return rows.map(({ post_likes, comments, ...post }) => ({
        ...post,
        like_count: post_likes[0]?.count ?? 0,
        comment_count: comments[0]?.count ?? 0,
        liked: likedIds.has(post.id),
    }));
}

export async function setLiked(postId: number, liked: boolean) {
    const { error } = liked
        ? await supabase.from("post_likes").insert({ post_id: postId })
        : await supabase.from("post_likes").delete().eq("post_id", postId);
    if (error) throw error;
}

/** Pins or unpins a post at the top of its church feed. Only that church's admins can; throws otherwise. */
export async function setPinned(postId: number, pinned: boolean) {
    const { data, error } = await supabase.from("posts").update({ pinned }).eq("id", postId).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw new Error("Not allowed to pin this post.");
}

const REPORT_REASONS = ["Spam", "Harassment or hate", "Sexual or violent content", "Something else"];

/** Asks for a reason and files a report about a post, comment or user. */
export function report(target: { post_id?: number; comment_id?: number; reported_user_id: string }) {
    Alert.alert("Report", "Why are you reporting this?", [
        ...REPORT_REASONS.map((reason) => ({
            text: reason,
            onPress: async () => {
                const { error } = await supabase.from("reports").insert({ ...target, reason });
                if (error) toastError("Couldn't send your report. Please try again.");
                else toastSuccess("Thanks for reporting. We'll review it.");
            },
        })),
        { text: "Cancel", style: "cancel" },
    ]);
}

/** Confirms, then blocks a user. Their posts and comments disappear for both of you. */
export function confirmBlock(author: Author, onBlocked: () => void) {
    Alert.alert(
        `Block @${author.username}?`,
        "You won't see each other's posts or comments, and any follow between you is removed. You can unblock them in Settings.",
        [
            { text: "Cancel", style: "cancel" },
            {
                text: "Block",
                style: "destructive",
                onPress: async () => {
                    const { error } = await supabase.from("blocks").insert({ blocked_id: author.id });
                    if (error) return toastError("Couldn't block this user.");
                    toastSuccess(`Blocked @${author.username}.`);
                    onBlocked();
                },
            },
        ]
    );
}
