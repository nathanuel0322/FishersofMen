import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { colorSet } from "./GlobalStyles";

const FormInput = ({
    labelValue,
    placeholderText,
    multiline,
    style,
    ...rest
}: TextInputProps & { labelValue: string; placeholderText: string }) => (
    <View style={[styles.inputView, multiline && styles.multilineView]}>
        <TextInput
            value={labelValue}
            placeholder={placeholderText}
            placeholderTextColor="#666"
            multiline={multiline}
            style={[styles.input, multiline && styles.multilineInput, style]}
            {...rest}
        />
    </View>
);

export default FormInput;

const styles = StyleSheet.create({
    inputView: {
        backgroundColor: colorSet.white,
        borderRadius: 30,
        height: 48,
        width: "100%",
        maxWidth: 340,
        marginBottom: 16,
        justifyContent: "center",
    },
    multilineView: {
        height: 140,
        borderRadius: 18,
    },
    input: {
        fontSize: 16,
        paddingHorizontal: 20,
        textAlign: "center",
        color: "#111",
    },
    multilineInput: {
        flex: 1,
        textAlign: "left",
        textAlignVertical: "top",
        paddingTop: 14,
        paddingBottom: 14,
    },
});
