import { Image } from "react-native";

const blankAvatar = require("../assets/images/blankpfp.png");

export default function Avatar({ uri, size }: { uri: string | null | undefined; size: number }) {
    return (
        <Image
            source={uri ? { uri } : blankAvatar}
            style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#1D202D" }}
            accessibilityIgnoresInvertColors
        />
    );
}
