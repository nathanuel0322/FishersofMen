import { ActivityIndicator, Text, TouchableOpacity, ViewStyle, StyleProp } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const backgrounds: Record<Variant, string> = {
    primary: colorSet.primary4,
    secondary: colorSet.neutral11,
    danger: colorSet.red7,
    ghost: "transparent",
};

export default function Button({
    title,
    onPress,
    variant = "primary",
    icon,
    loading = false,
    disabled = false,
    small = false,
    style,
}: {
    title: string;
    onPress: () => void;
    variant?: Variant;
    icon?: keyof typeof Ionicons.glyphMap;
    loading?: boolean;
    disabled?: boolean;
    small?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const inactive = disabled || loading;
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={inactive}
            style={[
                {
                    backgroundColor: backgrounds[variant],
                    opacity: inactive ? 0.6 : 1,
                    paddingVertical: small ? 8 : 13,
                    paddingHorizontal: small ? 14 : 20,
                    borderRadius: small ? 12 : 16,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    borderWidth: variant === "ghost" ? 1 : 0,
                    borderColor: colorSet.neutral11,
                },
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator size="small" color="white" />
            ) : (
                icon && <Ionicons name={icon} size={small ? 16 : 18} color="white" />
            )}
            <Text style={{ color: "white", fontWeight: "600", fontSize: small ? 14 : 16 }}>{title}</Text>
        </TouchableOpacity>
    );
}
