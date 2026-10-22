import { Image, ImageStyle, StyleProp } from "react-native";

export default function Avatar({
    uri,
    size = 44,
    radius,
    style,
}: {
    uri?: string | null;
    size?: number;
    radius?: number;
    style?: StyleProp<ImageStyle>;
}) {
    return (
        <Image
            source={uri ? { uri } : require("../../assets/images/blankpfp.png")}
            style={[
                { width: size, height: size, borderRadius: radius ?? size * 0.3, backgroundColor: "#1D202D" },
                style,
            ]}
        />
    );
}
