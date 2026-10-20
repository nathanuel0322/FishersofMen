import React, { useContext, useEffect, useState } from "react";
import { Text, View, StyleSheet, TouchableOpacity, Switch, useWindowDimensions } from "react-native";
import PrivateIcon from "../../../../assets/icons/privateicon.svg";
import Sepline from "../../../../assets/icons/sepline.svg";
import BlockedIcon from "../../../../assets/icons/blockedicon.svg";
import { AuthContext } from "../../../../components/authentication/AuthProvider";
import { supabase } from "../../../../supabase";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { router } from "expo-router";

export default function Privacy() {
    const { width } = useWindowDimensions();
    const { user, setUser } = useContext(AuthContext);
    const [isPrivate, setIsPrivate] = useState(false);

    //   useEffect(() => {
    //     console.log("isPrivate updated to:", isPrivate);
    //   }, [isPrivate]);

    useEffect(() => {
        if (!user) return;
        setIsPrivate(user.private ?? false);
    }, [user]);

    return (
        <View className="!bg-primary1 h-full">
            <SettingsStackHeader currentPage={"Privacy"} hideRightButton={true} />
            <View style={{ left: 0 }}>
                <Text style={[settingsstyles.settingspressablestext, { marginLeft: 24, marginTop: 16 }]}>
                    Account Privacy
                </Text>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <View style={settingsstyles.settingspressables}>
                        <PrivateIcon />
                        <Text style={settingsstyles.settingspressablestext}>Private Account</Text>
                    </View>
                    <Switch
                        trackColor={{ false: "rgba(29, 32, 45, 1)", true: "rgba(243, 115, 112, 1)" }}
                        thumbColor={"white"}
                        ios_backgroundColor="rgba(14, 17, 28, 1)"
                        onValueChange={async (value) => {
                            if (!user) return;
                            const { data, error } = await supabase
                                .from("users")
                                .update({ private: value })
                                .eq("id", user.id)
                                .select();
                            if (error) console.error("error updating user data:", error);
                            else {
                                console.log("data:", data);
                                setIsPrivate(value);
                                setUser({ ...user, private: value });
                            }
                        }}
                        value={isPrivate}
                        style={{ marginRight: 32, transform: [{ scaleX: 1.1 }, { scaleY: 1.1 }] }}
                    />
                </View>
                <Text
                    style={{ color: "#C2C4D4", fontSize: 14, marginHorizontal: 24, marginTop: -16, marginBottom: 20 }}
                >
                    {isPrivate
                        ? "Only people you approve can follow you and see your posts, bio and church."
                        : "Anyone can follow you and see your posts. Turn this on to approve followers first."}
                </Text>
                <View>
                    <Sepline width={width} height={1} preserveAspectRatio="none" />
                </View>
                <Text style={[settingsstyles.settingspressablestext, { marginLeft: 24, marginTop: 24 }]}>
                    Connections
                </Text>
                <TouchableOpacity
                    style={settingsstyles.settingspressables}
                    onPress={() => router.push("/(tabs)/profile/settings/blockedaccounts")}
                >
                    <BlockedIcon />
                    <Text style={settingsstyles.settingspressablestext}>Blocked Accounts</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const settingsstyles = StyleSheet.create({
    settingspressables: {
        flexDirection: "row",
        marginLeft: 24,
        alignItems: "center",
        paddingVertical: 32,
    },

    settingspressablestext: {
        color: "white",
        fontSize: 16,
        marginLeft: 8,
    },
});
