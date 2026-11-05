import { supabase } from "@/supabase";
import { PostAuthor } from "@/components/feed/posts";

// Friends are mutual: one person sends a request and the other accepts. Every change goes through
// RPCs in supabase/migrations/20261106120000_friends.sql, which check blocks and privacy.
export type FriendStatus = "friends" | "request_sent" | "request_received";

export interface FriendRequest extends PostAuthor {
    direction: "incoming" | "outgoing";
    created_at: string;
}

export interface Friend extends PostAuthor {
    // whether this person is also the signed-in user's friend
    is_my_friend: boolean;
    friends_since: string | null;
}

export interface SuggestedPerson extends PostAuthor {
    mutual_friends: number;
    same_church: boolean;
}

type RpcError = { message?: string } | null;

function check(error: RpcError, what: string) {
    if (error) {
        console.error(`Error ${what}:`, error);
        throw error;
    }
}

// returns "friends" when the other person had already sent you a request (sending accepts it)
export async function sendFriendRequest(target: string): Promise<FriendStatus> {
    const { data, error } = await supabase.rpc("send_friend_request", { target });
    check(error, "sending friend request");
    return data as FriendStatus;
}

export async function acceptFriendRequest(requester: string) {
    const { error } = await supabase.rpc("accept_friend_request", { requester });
    check(error, "accepting friend request");
}

export async function declineFriendRequest(requester: string) {
    const { error } = await supabase.rpc("decline_friend_request", { requester });
    check(error, "declining friend request");
}

export async function cancelFriendRequest(target: string) {
    const { error } = await supabase.rpc("cancel_friend_request", { target });
    check(error, "cancelling friend request");
}

export async function removeFriend(target: string) {
    const { error } = await supabase.rpc("remove_friend", { target });
    check(error, "removing friend");
}

export async function fetchFriendRequests(): Promise<FriendRequest[]> {
    const { data, error } = await supabase.rpc("get_friend_requests");
    check(error, "loading friend requests");
    return (data ?? []) as FriendRequest[];
}

// throws when the account is private (and you're not a friend or accepted follower) or unavailable
export async function fetchFriends(userId: string): Promise<Friend[]> {
    const { data, error } = await supabase.rpc("get_friends", { target: userId });
    check(error, "loading friends");
    return (data ?? []) as Friend[];
}

export async function fetchPeopleYouMayKnow(maxResults = 20): Promise<SuggestedPerson[]> {
    const { data, error } = await supabase.rpc("get_people_you_may_know", { max_results: maxResults });
    check(error, "loading suggestions");
    return (data ?? []) as SuggestedPerson[];
}

// "2 mutual friends · Your church"
export function suggestionReason(person: SuggestedPerson) {
    const parts: string[] = [];
    if (person.mutual_friends > 0)
        parts.push(`${person.mutual_friends} mutual friend${person.mutual_friends === 1 ? "" : "s"}`);
    if (person.same_church) parts.push("Your church");
    return parts.join(" · ");
}
