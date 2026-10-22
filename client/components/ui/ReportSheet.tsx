import { useContext } from "react";
import ActionSheet from "./ActionSheet";
import { AuthContext } from "../authentication/AuthProvider";
import { report } from "../data/social";
import { errorMessage, toastError, toastSuccess } from "../GlobalFunctions";
import { ReportTarget } from "../types";

const REASONS = ["Spam", "Harassment or bullying", "Inappropriate content", "False information", "Something else"];

export default function ReportSheet({
    visible,
    onClose,
    targetType,
    targetId,
}: {
    visible: boolean;
    onClose: () => void;
    targetType: ReportTarget;
    targetId: string | number;
}) {
    const { user } = useContext(AuthContext);

    return (
        <ActionSheet
            visible={visible}
            onClose={onClose}
            title={`Why are you reporting this ${targetType}?`}
            actions={REASONS.map((reason) => ({
                label: reason,
                onPress: async () => {
                    if (!user) return;
                    try {
                        await report(user.id, targetType, targetId, reason);
                        toastSuccess("Thanks, we'll review your report");
                    } catch (e) {
                        toastError(errorMessage(e));
                    }
                },
            }))}
        />
    );
}
