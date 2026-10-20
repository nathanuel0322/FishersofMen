export interface Church {
    id: number;
    lat: number;
    lng: number;
    name: string;
    photo_name: string;
    formatted_address: string;
    description?: string | null;
    denomination?: string | null;
    service_times?: string | null;
    website?: string | null;
    phone?: string | null;
    email?: string | null;
    join_policy?: JoinPolicy;
}

export type JoinPolicy = "open" | "approval";

// Public fields of a row in the users table.
export interface Profile {
    id: string;
    username: string | null;
    name: string | null;
    imgurl: string | null;
    coverurl: string | null;
    bio: string | null;
    private: boolean | null;
    church_id: number | string | null;
}

export type MemberRole = "member" | "admin" | "owner";
export type MemberStatus = "pending" | "active";

export interface Membership {
    church_id: number;
    user_id: string;
    role: MemberRole;
    status: MemberStatus;
    created_at: string;
}

export interface ChurchMember extends Membership {
    profile?: Profile;
}

// "none" means no row; "pending" is a request to a private account.
export type FollowStatus = "none" | "pending" | "accepted";

export interface FeedPost {
    id: number;
    created_at: string;
    user_id: string;
    church_id: number | string;
    title: string | null;
    body: string;
    is_announcement: boolean;
    pinned: boolean;
    like_count: number;
    comment_count: number;
    liked_by_me: boolean;
    author?: Profile;
}

export interface PostComment {
    id: number;
    post_id: number;
    user_id: string;
    body: string;
    created_at: string;
    author?: Profile;
}

export interface ChurchEvent {
    id: number;
    church_id: number;
    title: string;
    description: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string | null;
    created_by: string | null;
    created_at: string;
}

export interface ChatMessage {
    id: number;
    church_id: number;
    user_id: string;
    body: string;
    created_at: string;
    author?: Profile;
}

export type ClaimStatus = "pending" | "approved" | "rejected";

export interface ChurchClaim {
    id: number;
    church_id: number;
    user_id: string;
    role_title: string | null;
    message: string | null;
    status: ClaimStatus;
    created_at: string;
    reviewed_at: string | null;
    profile?: Profile;
    church?: Church;
}

export type ReportTarget = "user" | "post" | "comment" | "message" | "church";
