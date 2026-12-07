import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase";
import { Church } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";
import Avatar from "../Avatar";
import { ChurchCard } from "../maps/ChurchCard";
import { fetchFollowCounts } from "../people/people";

export interface ProfileSummary {
    id: string;
    username: string;
    name: string | null;
    bio?: string | null;
    imgurl: string | null;
    coverurl?: string | null;
    church_id?: number | null;
    favorites?: number[];
}

/** Follower and following counts for a user; refetches when `refreshKey` changes. */
export function useFollowCounts(userId: string, refreshKey: unknown = null) {
    const [counts, setCounts] = useState({ followers: 0, following: 0 });
    useEffect(() => {
        if (!userId) return;
        fetchFollowCounts(userId)
            .then(setCounts)
            .catch((error) => console.warn(error));
    }, [userId, refreshKey]);
    return counts;
}

export default function ProfileHeader({
    profile,
    counts,
    onAvatarPress,
    onCoverPress,
    uploading,
    children,
}: {
    profile: ProfileSummary;
    counts?: { followers: number; following: number };
    onAvatarPress?: () => void;
    onCoverPress?: () => void;
    uploading?: "avatar" | "cover" | null;
    children?: React.ReactNode;
}) {
    const { width } = useWindowDimensions();
    const avatarSize = width * 0.28;

    return (
        <View className="items-center">
            <Pressable
                onPress={onCoverPress}
                disabled={!onCoverPress}
                style={{ width, height: width / 3, backgroundColor: colorSet.neutral11 }}
                className="items-center justify-center"
                accessibilityLabel={onCoverPress ? "Change header photo" : undefined}
            >
                {uploading === "cover" ? (
                    <ActivityIndicator color={colorSet.white} />
                ) : profile.coverurl ? (
                    <Image source={{ uri: profile.coverurl }} style={{ width: "100%", height: "100%" }} />
                ) : (
                    onCoverPress && (
                        <View className="absolute top-4 right-4 flex-row items-center gap-2 bg-primary1/60 rounded-full px-3 py-1.5">
                            <Ionicons name="image-outline" size={20} color={colorSet.secondary6} />
                            <Text className="text-secondary6 text-sm">Add a header photo</Text>
                        </View>
                    )
                )}
            </Pressable>

            <Pressable
                onPress={onAvatarPress}
                disabled={!onAvatarPress}
                style={{
                    marginTop: -avatarSize / 2,
                    borderRadius: avatarSize / 2,
                    borderWidth: 4,
                    borderColor: colorSet.primary1,
                }}
                accessibilityLabel={onAvatarPress ? "Change profile photo" : undefined}
            >
                {uploading === "avatar" ? (
                    <View
                        style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }}
                        className="items-center justify-center bg-neutral11"
                    >
                        <ActivityIndicator color={colorSet.white} />
                    </View>
                ) : (
                    <Avatar uri={profile.imgurl} size={avatarSize} />
                )}
                {onAvatarPress && (
                    <View className="absolute bottom-1 right-1 bg-primary4 rounded-full p-1.5">
                        <Ionicons name="camera" size={16} color={colorSet.white} />
                    </View>
                )}
            </Pressable>

            {!!profile.name && <Text className="text-white text-2xl font-semibold mt-3">{profile.name}</Text>}
            <Text className="text-secondary6 text-base mt-0.5">@{profile.username}</Text>
            {!!profile.bio && <Text className="text-white text-center text-base mt-3 px-8">{profile.bio}</Text>}

            {counts && (
                <View className="flex-row gap-10 mt-4">
                    <Stat value={counts.followers} label="Followers" onPress={() => openConnections(profile.id, "followers")} />
                    <Stat value={counts.following} label="Following" onPress={() => openConnections(profile.id, "following")} />
                    <Stat value={profile.favorites?.length ?? 0} label="Saved" />
                </View>
            )}

            {children && <View className="w-full items-center px-6 mt-4">{children}</View>}
        </View>
    );
}

function openConnections(id: string, kind: "followers" | "following") {
    router.push({ pathname: "/connections/[id]", params: { id, kind } });
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
    return (
        <TouchableOpacity disabled={!onPress} onPress={onPress} accessibilityRole="button" className="items-center">
            <Text className="text-white text-xl font-semibold">{value}</Text>
            <Text className="text-secondary6 text-sm">{label}</Text>
        </TouchableOpacity>
    );
}

/** The user's church and saved churches, as tappable cards. */
export function ProfileChurches({ profile, emptyHint }: { profile: ProfileSummary; emptyHint?: string }) {
    const { width } = useWindowDimensions();
    const [churches, setChurches] = useState<Church[]>([]);
    const ids = [...new Set([...(profile.church_id ? [profile.church_id] : []), ...(profile.favorites ?? [])])];
    const idsKey = ids.join(",");

    useEffect(() => {
        if (ids.length === 0) return setChurches([]);
        supabase
            .from("churches")
            .select("*")
            .in("id", ids)
            .then(({ data }) => data && setChurches(data as Church[]));
    }, [idsKey]);

    const home = churches.find((church) => church.id === profile.church_id);
    const saved = churches.filter((church) => profile.favorites?.includes(church.id) && church.id !== profile.church_id);
    const open = (church: Church) => router.push({ pathname: "/church/[id]", params: { id: church.id } });

    return (
        <View className="w-full px-4 mt-6 gap-3">
            {home && (
                <>
                    <Text className="text-secondary6 font-semibold uppercase text-xs tracking-wider">Church</Text>
                    <ChurchCard church={home} width={width - 32} selected={false} onPress={() => open(home)} />
                </>
            )}
            {saved.length > 0 && (
                <Text className="text-secondary6 font-semibold uppercase text-xs tracking-wider mt-2">Saved Churches</Text>
            )}
            {saved.map((church) => (
                <ChurchCard key={church.id} church={church} width={width - 32} selected={false} onPress={() => open(church)} />
            ))}
            {!home && saved.length === 0 && emptyHint && (
                <TouchableOpacity onPress={() => router.navigate("/maps")} className="items-center py-6">
                    <Text className="text-secondary6 text-center">{emptyHint}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}
