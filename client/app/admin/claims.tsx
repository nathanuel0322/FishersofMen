import { useCallback, useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { format } from "date-fns";
import { AuthContext } from "@/components/authentication/AuthProvider";
import { confirmAction, errorMessage, toastError, toastSuccess } from "@/components/GlobalFunctions";
import { listPendingClaims, reviewClaim } from "@/components/data/churches";
import { displayName } from "@/components/data/profiles";
import { ChurchClaim } from "@/components/types";
import ScreenHeader from "@/components/ui/ScreenHeader";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import UserRow from "@/components/people/UserRow";
import ChurchRow from "@/components/church/ChurchRow";

// Platform admins (rows in the platform_admins table) approve church leaders here.
export default function ReviewClaims() {
    const { isPlatformAdmin } = useContext(AuthContext);
    const [claims, setClaims] = useState<ChurchClaim[] | null>(null);

    const load = useCallback(() => {
        listPendingClaims()
            .then(setClaims)
            .catch((e) => {
                toastError(errorMessage(e));
                setClaims([]);
            });
    }, []);

    useEffect(() => {
        if (isPlatformAdmin) load();
    }, [isPlatformAdmin, load]);

    const review = async (claim: ChurchClaim, approve: boolean) => {
        const who = displayName(claim.profile);
        const church = claim.church?.name ?? "this church";
        const ok = await confirmAction(approve ? `Make ${who} the owner of ${church}?` : `Reject ${who}'s claim?`, "", {
            confirmText: approve ? "Approve" : "Reject",
            destructive: !approve,
        });
        if (!ok) return;
        try {
            await reviewClaim(claim.id, approve);
            toastSuccess(approve ? "Claim approved" : "Claim rejected");
            load();
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    if (!isPlatformAdmin)
        return (
            <View className="flex-1 bg-primary1">
                <ScreenHeader title="Church claims" />
                <EmptyState icon="lock-closed-outline" title="Platform admins only" />
            </View>
        );

    return (
        <View className="flex-1 bg-primary1">
            <ScreenHeader title="Church claims" />
            {!claims ? (
                <ActivityIndicator size="large" style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={claims}
                    keyExtractor={(c) => c.id.toString()}
                    contentContainerStyle={{ padding: 16, maxWidth: 720, width: "100%", alignSelf: "center" }}
                    ListEmptyComponent={
                        <EmptyState icon="checkmark-done-outline" title="No claims waiting for review" />
                    }
                    renderItem={({ item }) => (
                        <View className="bg-neutral12 rounded-2xl p-3 mb-4">
                            {item.church && <ChurchRow church={item.church} />}
                            {item.profile && (
                                <UserRow
                                    profile={item.profile}
                                    subtitle={`${item.role_title ?? "No role given"} · ${format(new Date(item.created_at), "MMM d")}`}
                                />
                            )}
                            {!!item.message && <Text className="text-white px-4 pb-3">{item.message}</Text>}
                            <View className="flex-row gap-3 px-2 pb-1">
                                <Button title="Approve" style={{ flex: 1 }} onPress={() => review(item, true)} />
                                <Button
                                    title="Reject"
                                    variant="secondary"
                                    style={{ flex: 1 }}
                                    onPress={() => review(item, false)}
                                />
                            </View>
                        </View>
                    )}
                />
            )}
        </View>
    );
}
