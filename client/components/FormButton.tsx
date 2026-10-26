import { ActivityIndicator, Text, TouchableOpacity, StyleSheet, TouchableOpacityProps } from "react-native";
import { colorSet } from "./GlobalStyles";

const FormButton = ({
    buttonTitle,
    loading = false,
    disabled,
    style,
    ...rest
}: TouchableOpacityProps & { buttonTitle: string; loading?: boolean }) => (
    <TouchableOpacity
        accessibilityRole="button"
        style={[styles.buttonContainer, (disabled || loading) && styles.disabled, style]}
        disabled={disabled || loading}
        {...rest}
    >
        {loading ? <ActivityIndicator color={colorSet.white} /> : <Text style={styles.buttonText}>{buttonTitle}</Text>}
    </TouchableOpacity>
);

export default FormButton;

const styles = StyleSheet.create({
    buttonContainer: {
        marginTop: 10,
        width: "100%",
        maxWidth: 340,
        height: 52,
        backgroundColor: colorSet.primary4,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 30,
    },
    disabled: {
        opacity: 0.6,
    },
    buttonText: {
        fontSize: 18,
        fontWeight: "bold",
        color: colorSet.white,
    },
});
