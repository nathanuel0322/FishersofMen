import { Text, View, TouchableOpacity, StyleSheet, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import AddIcon from "../../assets/icons/addicon.svg";
import { colorSet } from "../GlobalStyles";
import { router, useNavigation } from "expo-router";
import { hideNavBar } from "../GlobalFunctions";

export default function SettingsStackHeader({
    currentPage,
    hideLeftButton = false,
    hideRightButton = false,
    navtoPage,
}: {
    currentPage: string;
    hideLeftButton?: boolean;
    hideRightButton?: boolean;
    navtoPage?: string;
}) {
    const { height } = useWindowDimensions();
    const navigation = useNavigation();

    return (
        <View style={[sshstyles.mainview, { height: height * 0.15 }]}>
            <TouchableOpacity
                style={[
                    sshstyles.pressable,
                    {
                        opacity: hideLeftButton ? 0 : 1,
                        backgroundColor: colorSet.neutral11,
                        marginTop: "5%",
                    },
                ]}
                onPress={() => {
                    if (navtoPage) router.push(navtoPage);
                    else {
                        if (!hideLeftButton) router.back();
                    }
                }}
            >
                <Ionicons name="chevron-back" size={30} color="white" />
            </TouchableOpacity>
            <Text style={{ color: "white", fontSize: 20, marginTop: "5%" }}>{currentPage}</Text>
            <TouchableOpacity
                style={[
                    sshstyles.pressable,
                    {
                        backgroundColor: colorSet.neutral12,
                        marginTop: "5%",
                        ...(hideRightButton && { opacity: 0 }),
                    },
                ]}
                onPress={() => hideNavBar(navigation)}
            >
                <BlurView
                    intensity={5}
                    style={{
                        backgroundColor: colorSet.cyan6,
                        borderRadius: 46,
                        width: "13.3333333%",
                        height: "13.3333333%",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <AddIcon />
                </BlurView>
            </TouchableOpacity>
        </View>
    );
}

const sshstyles = StyleSheet.create({
    mainview: {
        backgroundColor: colorSet.neutral12,
        flexDirection: "row",
        width: "100%",
        alignItems: "center",
        justifyContent: "space-around",
    },
    pressable: {
        width: "13.5%",
        height: "40%",
        borderRadius: 999,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
});
