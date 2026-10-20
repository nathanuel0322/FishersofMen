import React, { useContext } from "react";
import { Text, View, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PrivacyIcon from "../../../../assets/icons/privacyicon.svg";
import AccountIcon from "../../../../assets/icons/accountdetailicon.svg";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { AuthContext } from "../../../../components/authentication/AuthProvider";
import { colorSet } from "../../../../components/GlobalStyles";
import { router } from "expo-router";

export default function Settings() {
    const { isPlatformAdmin, logout } = useContext(AuthContext);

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
                {isPlatformAdmin && (
                    <TouchableOpacity
                        style={settingsstyles.settingspressables}
                        onPress={() => router.push("/admin/claims")}
                    >
                        <Ionicons name="shield-checkmark-outline" size={24} color="white" />
                        <Text style={settingsstyles.settingspressablestext}>Review Church Claims</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity style={settingsstyles.settingspressables} onPress={logout}>
                    <Ionicons name="log-out-outline" size={24} color={colorSet.red7} />
                    <Text style={[settingsstyles.settingspressablestext, { color: colorSet.red7 }]}>Log Out</Text>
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
