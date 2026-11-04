import React from "react";
import { Image, ImageStyle, StyleProp } from "react-native";

// A user's profile picture, falling back to the blank avatar
export default function Avatar({
    uri,
    size = 48,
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
            source={uri ? { uri } : require("../assets/images/blankpfp.png")}
            style={[{ width: size, height: size, borderRadius: radius ?? size / 4 }, style]}
            accessibilityLabel="Profile picture"
        />
    );
}
