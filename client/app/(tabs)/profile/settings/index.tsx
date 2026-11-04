import React from "react";
import { Text, View, StyleSheet, TouchableOpacity } from "react-native";
import PrivacyIcon from "../../../../assets/icons/privacyicon.svg";
import AccountIcon from "../../../../assets/icons/accountdetailicon.svg";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { router } from "expo-router";

export default function Settings() {
    return (
        <View className="!bg-primary1 h-full">
            <SettingsStackHeader currentPage={"Settings"} hideRightButton={true} />
            <View style={{ left: 0 }}>
                <TouchableOpacity
                    style={settingsstyles.settingspressables}
                    onPress={() => router.push("/(tabs)/profile/settings/privacy")}
                >
                    <PrivacyIcon />
                    <Text style={settingsstyles.settingspressablestext}>Privacy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={settingsstyles.settingspressables}
                    onPress={() => router.push("/(tabs)/profile/settings/accountdetails")}
                >
                    <AccountIcon />
                    <Text style={settingsstyles.settingspressablestext}>Account Details</Text>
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
        fontSize: 18,
        marginLeft: 9,
    },
});
