import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity } from "react-native";
import { AuthContext } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";
import { toastError } from "../GlobalFunctions";
import { FollowStatus, followPerson, unfollowPerson } from "./people";

/** Follow / Requested / Following pill. Tapping the latter two undoes the follow. */
export default function FollowButton({
    userId,
    status: initial,
    onChange,
}: {
    userId: string;
    status: FollowStatus;
    onChange?: (status: FollowStatus) => void;
}) {
    const { user } = useContext(AuthContext);
    const [status, setStatus] = useState(initial);
    const [saving, setSaving] = useState(false);
    useEffect(() => setStatus(initial), [initial]);

    const toggle = async () => {
        if (!user) return;
        setSaving(true);
        try {
            const next = status === "none" ? await followPerson(userId) : (await unfollowPerson(user.id, userId), "none");
            setStatus(next);
            onChange?.(next);
        } catch (error) {
            console.warn(error);
            toastError("Couldn't update your follow.");
        } finally {
            setSaving(false);
        }
    };

    const label = status === "accepted" ? "Following" : status === "pending" ? "Requested" : "Follow";
    return (
        <TouchableOpacity
            onPress={toggle}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={{ backgroundColor: status === "none" ? colorSet.primary4 : colorSet.neutral11, minWidth: 96 }}
            className="h-9 px-4 rounded-full items-center justify-center"
        >
            {saving ? (
                <ActivityIndicator color={colorSet.white} size="small" />
            ) : (
                <Text className="text-white font-semibold">{label}</Text>
            )}
        </TouchableOpacity>
    );
}
