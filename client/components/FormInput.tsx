import { useContext } from "react";
import { View, StyleSheet, useWindowDimensions } from "react-native";
import { AuthContext } from "./authentication/AuthProvider";
import { colorSet } from "./GlobalStyles";
import CustomTextInput from "./CustomTextInput";

const FormInput = ({
    labelValue,
    placeholderText,
    ...rest
}: {
    labelValue: string;
    placeholderText: string;
    [key: string]: any;
}) => {
    const { width } = useWindowDimensions();
    const { loading } = useContext(AuthContext);

    return (
        <View style={[styles.inputView, { width: loading ? width * 0.7 : 300 }]}>
            <CustomTextInput
                value={labelValue}
                style={{ width: loading ? width * 0.7 : 300, textAlign: "center" }}
                numberOfLines={1}
                placeholder={placeholderText}
                {...rest}
            />
        </View>
    );
};

export default FormInput;

const styles = StyleSheet.create({
    inputView: {
        backgroundColor: colorSet.white,
        borderRadius: 30,
        height: 45,
        marginBottom: 20,
        alignItems: "center",
        justifyContent: "center",
    },
});
