import { Text, TouchableOpacity, View } from "react-native";
import { colorSet } from "../GlobalStyles";

export default function Segmented<T extends string>({
    options,
    value,
    onChange,
    labels,
}: {
    options: readonly T[];
    value: T;
    onChange: (value: T) => void;
    labels?: Partial<Record<T, string>>;
}) {
    return (
        <View className="flex-row bg-neutral11 rounded-2xl p-1">
            {options.map((option) => {
                const active = option === value;
                return (
                    <TouchableOpacity
                        key={option}
                        onPress={() => onChange(option)}
                        className="flex-1 items-center py-2 rounded-xl"
                        style={{ backgroundColor: active ? colorSet.primary4 : "transparent" }}
                    >
                        <Text style={{ color: active ? "white" : colorSet.secondary6, fontWeight: "600" }}>
                            {labels?.[option] ?? option}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}
