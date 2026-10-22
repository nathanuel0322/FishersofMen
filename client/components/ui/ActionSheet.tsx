import { Modal, Platform, Pressable, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colorSet } from "../GlobalStyles";

export interface SheetAction {
    label: string;
    icon?: keyof typeof Ionicons.glyphMap;
    destructive?: boolean;
    onPress: () => void;
}

// Cross-platform bottom menu (Alert.alert can't show more than 3 buttons on Android or any on web).
export default function ActionSheet({
    visible,
    title,
    actions,
    onClose,
}: {
    visible: boolean;
    title?: string;
    actions: SheetAction[];
    onClose: () => void;
}) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <Pressable
                onPress={onClose}
                style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }}
            >
                <Pressable
                    style={{
                        backgroundColor: colorSet.neutral11,
                        borderTopLeftRadius: 24,
                        borderTopRightRadius: 24,
                        paddingBottom: 32,
                        paddingTop: 12,
                        width: "100%",
                        maxWidth: 640,
                        alignSelf: "center",
                    }}
                >
                    <View className="self-center w-12 h-1.5 rounded-full bg-secondary6 opacity-40 mb-3" />
                    {title && <Text className="text-secondary6 text-center text-sm mb-2 px-6">{title}</Text>}
                    {actions.map((action) => (
                        <TouchableOpacity
                            key={action.label}
                            className="flex-row items-center px-6 py-4 gap-3"
                            onPress={() => {
                                onClose();
                                // iOS can't present another modal or alert until this one finishes dismissing.
                                setTimeout(action.onPress, Platform.OS === "ios" ? 400 : 0);
                            }}
                        >
                            {action.icon && (
                                <Ionicons
                                    name={action.icon}
                                    size={22}
                                    color={action.destructive ? colorSet.red7 : "white"}
                                />
                            )}
                            <Text
                                style={{
                                    color: action.destructive ? colorSet.red7 : "white",
                                    fontSize: 17,
                                    fontWeight: "500",
                                }}
                            >
                                {action.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity className="px-6 py-4 items-center" onPress={onClose}>
                        <Text className="text-secondary6 text-base">Cancel</Text>
                    </TouchableOpacity>
                </Pressable>
            </Pressable>
        </Modal>
    );
}
