import React from "react";
import { Text, View, StyleSheet, TouchableOpacity } from "react-native";
import PrivacyIcon from "../../../../assets/icons/privacyicon.svg";
import AccountIcon from "../../../../assets/icons/accountdetailicon.svg";
import SettingsStackHeader from "../../../../components/settings/SettingsStackHeader";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL, TERMS_URL, openLegalLink } from "@/constants/legal";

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
                <TouchableOpacity style={settingsstyles.settingspressables} onPress={() => openLegalLink(PRIVACY_POLICY_URL)}>
                    <Ionicons name="document-lock-outline" size={22} color="white" />
                    <Text style={settingsstyles.settingspressablestext}>Privacy Policy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={settingsstyles.settingspressables} onPress={() => openLegalLink(TERMS_URL)}>
                    <Ionicons name="document-text-outline" size={22} color="white" />
                    <Text style={settingsstyles.settingspressablestext}>Terms of Service</Text>
                </TouchableOpacity>
                {SUPPORT_EMAIL ? (
                    <TouchableOpacity
                        style={settingsstyles.settingspressables}
                        onPress={() => openLegalLink(`mailto:${SUPPORT_EMAIL}`)}
                    >
                        <Ionicons name="mail-outline" size={22} color="white" />
                        <Text style={settingsstyles.settingspressablestext}>Contact Support</Text>
                    </TouchableOpacity>
                ) : null}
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
