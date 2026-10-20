import { Text, TextInput, TextInputProps, View } from "react-native";
import { colorSet } from "../GlobalStyles";

// Labeled text input for in-app forms (the auth screens use FormInput).
export default function Field({
    label,
    hint,
    multiline,
    style,
    ...props
}: TextInputProps & { label: string; hint?: string }) {
    return (
        <View className="mb-4">
            <Text className="text-secondary6 text-sm mb-1.5 ml-1">{label}</Text>
            <TextInput
                placeholderTextColor="#6B6F80"
                multiline={multiline}
                style={[
                    {
                        backgroundColor: colorSet.neutral11,
                        color: "white",
                        borderRadius: 14,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        fontSize: 16,
                        minHeight: multiline ? 96 : undefined,
                        textAlignVertical: multiline ? "top" : "center",
                    },
                    style,
                ]}
                {...props}
            />
            {hint && <Text className="text-secondary6 text-xs mt-1 ml-1 opacity-70">{hint}</Text>}
        </View>
    );
}
