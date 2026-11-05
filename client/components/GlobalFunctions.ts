import { supabase } from "../supabase";
import { Platform } from "react-native";
import Toast from "react-native-toast-message";
import { NavigationProp, NavigationState } from "@react-navigation/native";
import { colorSet } from "./GlobalStyles";
import * as ImagePicker from "expo-image-picker";

let toast: typeof import("react-hot-toast").toast;

type ToastPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";

if (Platform.OS === "web") {
    toast = require("react-hot-toast").toast;
}

export const hideNavBar = (
    navigation: Omit<NavigationProp<ReactNavigation.RootParamList>, "getState"> & {
        getState(): NavigationState | undefined;
    }
) => navigation.setOptions({ tabBarStyle: { display: "none" } });

export const showNavBar = (
    navigation: Omit<NavigationProp<ReactNavigation.RootParamList>, "getState"> & {
        getState(): NavigationState | undefined;
    },
    screen_width: number
) => {
    navigation.setOptions({
        tabBarStyle: {
            display: "flex",
            position: "absolute",
            bottom: 25,
            left: 20,
            right: 20,
            elevation: 24,
            backgroundColor: colorSet.primary1,
            borderRadius: 25,
            height: 70,
            width: screen_width * 0.914666667,
            shadowOffset: {
                width: 0,
                height: 12,
            },
            shadowOpacity: 0.58,
            shadowRadius: 16.0,
            opacity: 1,
        },
    });
};

function base64ToUint8Array(base64: string) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Upload server in server/ (deployed on Render). It checks the user's session, uploads the photo to
// Backblaze B2 under the user's own file name and removes the photo it replaces.
const UPLOAD_SERVER_URL = "https://fishers-of-men.onrender.com";
const B2_DOWNLOAD_URL = "https://f004.backblazeb2.com/file/fishersofmen";

export const uploadFileToBackblaze = async (result: ImagePicker.ImagePickerResult, location: "profilepic" | "headers") => {
    try {
        // Convert the image data from Base64 to binary
        const base64 = result.assets![0].base64 as string;
        const binaryImage = base64ToUint8Array(base64);

        // fetch accepts raw bytes on every platform. On native, React Native base64-encodes them for the
        // network layer. Don't wrap them in a Blob: RN's Blob throws on ArrayBuffer/typed-array parts.
        const body = binaryImage as unknown as BodyInit;

        const {
            data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
            console.error("User not authenticated");
            throw new Error("User not authenticated");
        }

        const uploadResponse = await fetch(`${UPLOAD_SERVER_URL}/upload?location=${location}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/octet-stream",
            },
            body,
        });

        if (uploadResponse.ok) {
            const data = await uploadResponse.json();
            const filelink = `${B2_DOWNLOAD_URL}/${data.fileName}`;

            // Add cache-busting query parameter
            const cacheBustedFilelink = `${filelink}?v=${Date.now()}`;

            try {
                const updateObject =
                    location === "headers" ? { coverurl: cacheBustedFilelink } : { imgurl: cacheBustedFilelink };
                const { error } = await supabase.from("users").update(updateObject).eq("id", session.user.id);
                if (error) {
                    console.error("Error inserting file into database:", error);
                    throw new Error("Error inserting file into database");
                }
                return cacheBustedFilelink;
            } catch (error) {
                console.error("Error updating user:", error);
                throw new Error("Error updating user");
            }
        } else {
            console.error("File upload failed:", uploadResponse.status, await uploadResponse.text());
            throw new Error("File upload failed");
        }
    } catch (error) {
        console.error("Error during file upload:", error);
        // Return false on error
        return null;
    }
};

const successStyle = {
    position: "top-center" as ToastPosition,
    style: {
        background: "#61d345",
        color: "#fff",
    },
    iconTheme: {
        primary: "#fff",
        secondary: "#61d345",
    },
};

const errorStyle = {
    position: "top-center" as ToastPosition,
    style: {
        background: "red",
        color: "#fff",
    },
    iconTheme: {
        primary: "#fff",
        secondary: "red",
    },
};

export function toastSuccess(message: string) {
    Platform.OS === "web" ? toast.success(message, successStyle) : Toast.show({ type: "success", text1: message });
}

export function toastError(message: string) {
    console.error("Error:", message);
    if (Platform.OS === "web") toast.error(message, errorStyle);
    else Toast.show({ type: "error", text1: message });
}
