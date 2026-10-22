import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../authentication/AuthProvider";
import { confirmAction, errorMessage, toastError } from "../GlobalFunctions";
import { follow, unfollow } from "../data/social";
import { FollowStatus } from "../types";
import Button from "../ui/Button";

export default function FollowButton({
    targetId,
    status: initialStatus,
    followsMe = false,
    small = true,
    onChange,
}: {
    targetId: string;
    status: FollowStatus;
    followsMe?: boolean;
    small?: boolean;
    onChange?: (status: FollowStatus) => void;
}) {
    const { user } = useContext(AuthContext);
    const [status, setStatus] = useState(initialStatus);
    const [busy, setBusy] = useState(false);

    useEffect(() => setStatus(initialStatus), [initialStatus]);

    if (!user || user.id === targetId) return null;

    const update = (next: FollowStatus) => {
        setStatus(next);
        onChange?.(next);
    };

    const press = async () => {
        setBusy(true);
        try {
            if (status === "none") {
                update(await follow(user.id, targetId));
            } else {
                if (status === "accepted" && !(await confirmAction("Unfollow?", "", { confirmText: "Unfollow" })))
                    return;
                await unfollow(user.id, targetId);
                update("none");
            }
        } catch (e) {
            toastError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    if (status === "accepted")
        return <Button small={small} title="Following" variant="secondary" onPress={press} loading={busy} />;
    if (status === "pending")
        return <Button small={small} title="Requested" variant="ghost" onPress={press} loading={busy} />;
    return <Button small={small} title={followsMe ? "Follow back" : "Follow"} onPress={press} loading={busy} />;
}
