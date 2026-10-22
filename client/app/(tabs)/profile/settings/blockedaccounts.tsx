import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Text, View, StyleSheet, ScrollView, useWindowDimensions } from "react-native";
import { AuthContext } from "../../../../components/authentication/AuthProvider";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { errorMessage, toastError, toastSuccess } from "../../../../components/GlobalFunctions";
import { displayName } from "../../../../components/data/profiles";
import { listBlocked, unblock } from "../../../../components/data/social";
import { Profile } from "../../../../components/types";
import UserRow from "../../../../components/people/UserRow";
import Button from "../../../../components/ui/Button";

export default function BlockedAccounts() {
    const { height } = useWindowDimensions();
    const [blockedusers, setBlockedUsers] = useState<Profile[] | null>(null);
    const { user } = useContext(AuthContext);

    useEffect(() => {
        if (!user) return;
        listBlocked(user.id)
            .then(setBlockedUsers)
            .catch((e) => {
                toastError(errorMessage(e));
                setBlockedUsers([]);
            });
    }, [user?.id]);

    const unblockUser = async (profile: Profile) => {
        if (!user) return;
        try {
            await unblock(user.id, profile.id);
            setBlockedUsers((prev) => prev?.filter((p) => p.id !== profile.id) ?? null);
            toastSuccess(`Unblocked ${displayName(profile)}`);
        } catch (e) {
            toastError(errorMessage(e));
        }
    };

    return (
        <View className="!bg-primary1 h-full">
            <SettingsStackHeader currentPage={"Blocked Accounts"} hideRightButton={true} />
            {blockedusers === null ? (
                <ActivityIndicator size="large" style={{ marginTop: height * 0.2 }} />
            ) : blockedusers.length !== 0 ? (
                <ScrollView>
                    {blockedusers.map((item) => (
                        <UserRow
                            key={item.id}
                            profile={item}
                            right={
                                <Button small variant="secondary" title="Unblock" onPress={() => unblockUser(item)} />
                            }
                        />
                    ))}
                </ScrollView>
            ) : (
                <View
                    style={[blockedstyles.blockedviews, { paddingTop: 17, paddingBottom: 24, marginTop: height * 0.3 }]}
                >
                    <Text
                        style={[
                            blockedstyles.blockedviewstext,
                            { fontSize: 20, paddingBottom: 8, textAlign: "center" },
                        ]}
                    >
                        No blocked accounts
                    </Text>
                </View>
            )}
        </View>
    );
}

const blockedstyles = StyleSheet.create({
    blockedviews: {
        flexDirection: "row",
        paddingLeft: 24,
        paddingRight: 24,
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 17,
        width: "100%",
    },

    blockedviewstext: {
        color: "white",
    },
});
