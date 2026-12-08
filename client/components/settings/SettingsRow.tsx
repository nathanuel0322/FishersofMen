import { Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export default function SettingsRow({
    icon,
    label,
    onPress,
    destructive = false,
    trailing,
}: {
    icon: IconName;
    label: string;
    onPress?: () => void;
    destructive?: boolean;
    /** Replaces the chevron; pass null for nothing. */
    trailing?: React.ReactNode;
}) {
    const color = destructive ? colorSet.red7 : colorSet.white;
    return (
        <TouchableOpacity
            disabled={!onPress}
            onPress={onPress}
            accessibilityRole={onPress ? "button" : undefined}
            className="flex-row items-center px-5 py-4 gap-4 border-b border-neutral11"
        >
            <Ionicons name={icon} size={22} color={color} />
            <Text style={{ color }} className="text-base flex-1">
                {label}
            </Text>
            {trailing !== undefined
                ? trailing
                : onPress && <Ionicons name="chevron-forward" size={18} color={colorSet.secondary6} />}
        </TouchableOpacity>
    );
}
