import React, { useEffect } from "react";
import { Text, View, StyleSheet, TouchableOpacity, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import ArrowLeftIcon from "../../../../assets/icons/arrow-left-icon.svg";
import PrivacyIcon from "../../../../assets/icons/privacyicon.svg";
import AccountIcon from "../../../../assets/icons/accountdetailicon.svg";
import { colorSet } from "../../../../components/GlobalStyles";
import { hideNavBar, showNavBar } from "../../../../components/GlobalFunctions";
import { NavigationProp, NavigationState } from "@react-navigation/native";
import { router } from "expo-router";

export default function AccountDetails({
    navigation,
}: {
    navigation: Omit<NavigationProp<ReactNavigation.RootParamList>, "getState"> & {
        getState(): NavigationState | undefined;
    };
}) {
    const { height, width } = useWindowDimensions();

    useEffect(() => {
        hideNavBar(navigation);
        return () => showNavBar(navigation, width);
    }, [navigation, width]);

    return (
        <View>
            <View
                style={{
                    backgroundColor: colorSet.neutral12,
                    flexDirection: "row",
                    width: "100%",
                    height: height * 0.184729064,
                    alignItems: "center",
                }}
            >
                <TouchableOpacity
                    style={{
                        marginLeft: 27,
                        overflow: "hidden",
                        width: width * 0.133333333,
                        height: width * 0.133333333,
                        borderRadius: 46,
                        top: 10,
                    }}
                    onPress={() => router.back()}
                >
                    <BlurView
                        intensity={5}
                        style={{
                            backgroundColor: colorSet.neutral11,
                            borderRadius: 46,
                            width: width * 0.133333333,
                            height: width * 0.133333333,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <ArrowLeftIcon />
                    </BlurView>
                </TouchableOpacity>
                <Text style={{ color: "white", fontSize: 20, paddingLeft: width * 0.215, top: 10 }}>Settings</Text>
            </View>
            <View style={{ left: 0 }}>
                <TouchableOpacity style={settingsstyles.settingspressables}>
                    <PrivacyIcon />
                    <Text style={settingsstyles.settingspressablestext}>Privacy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={settingsstyles.settingspressables}>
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
