import { StyleSheet } from "react-native";

export const colorSet = {
    background: "#0A0B14",
    text: "#ffffff",
    primary1: "#0A0B14",
    primary2: "#FFFFFF",
    primary4: "#FF765E",
    secondary6: "#C2C4D4",
    accent1: "#F84263",
    white: "#FFFFFF",
    neutral5: "#D9D9D9",
    neutral11: "#1D202D",
    neutral12: "#0E111C",
    red7: "#E84749",
    red8: "#F37370",
    cyan6: "#13A8A8",
    blue6: "#177DDC",
};

export const GlobalStyles = StyleSheet.create({
    TextInput: {
        height: 100,
        flex: 1,
        padding: 10,
        textAlign: "center",
        fontSize: 16,
    },
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: colorSet.primary1,
    },
    auth_image: {
        marginBottom: 40,
        width: "50%",
        height: "25%",
        borderRadius: 12,
    },
});
