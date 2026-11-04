declare module "*.svg" {
    import React from "react";
    import { SvgProps } from "react-native-svg";
    const content: React.FC<SvgProps>;
    export default content;
}

declare module "*.png" {
    const value: string;
    export default value;
}

// Side-effect stylesheet imports (e.g. global.css for NativeWind)
declare module "*.css";
