import React from "react";
import { TextInput, TextInputProps } from "react-native";

const CustomTextInput: React.FC<TextInputProps> = ({ style, ...props }) => {
    return <TextInput style={style} placeholderTextColor="#666" {...props} />;
};

export default CustomTextInput;
