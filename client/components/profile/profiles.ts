import { supabase } from "@/supabase";
import { FriendStatus } from "@/components/profile/friends";

// Shape returned by the get_profile RPC (supabase/migrations/20261106120000_friends.sql).
// bio, church and the friend counts are only filled in when can_view is true (own profile, public
// account, accepted follower, or friend).
export interface Profile {
    id: string;
    username: string | null;
    name: string | null;
    imgurl: string | null;
    coverurl: string | null;
    private: boolean;
    follow_status: "pending" | "accepted" | null;
    // the caller's friendship with this user; null on your own profile
    friend_status: FriendStatus | null;
    can_view: boolean;
    followers_count: number;
    following_count: number;
    pending_requests_count: number | null;
    // only on your own profile
    friend_requests_count: number | null;
    friends_count: number | null;
    mutual_friends_count: number | null;
    bio: string | null;
    church: { id: number; name: string } | null;
}

// null when the user doesn't exist or has blocked the caller
export async function fetchProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase.rpc("get_profile", { target: userId });
    if (error) {
        console.error("Error fetching profile:", error);
        throw error;
    }
    return (data as Profile | null) ?? null;
}
