import { supabase } from "../supabase";
import { Buffer } from "buffer";
import { Alert, Linking, Platform } from "react-native";
import Rusha from "rusha";
import Toast from "react-native-toast-message";
import { NavigationProp, NavigationState } from "@react-navigation/native";
import { tabBarStyle } from "./GlobalStyles";
import * as ImagePicker from "expo-image-picker";
import { Church } from "./types";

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
    _screen_width?: number
) => navigation.setOptions({ tabBarStyle });

function base64ToUint8Array(base64: string) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

// const uploadUrl = await uploadFileToBackblaze(
//     base64String,
//     folder,
//     folder === "profilepic" ? user.imgurl : user.coverurl
// );
export const uploadFileToBackblaze = async (
    result: ImagePicker.ImagePickerResult,
    location: string,
    replace: boolean
) => {
    try {
        // Convert the image data from Base64 -> Uint8Array
        const base64 = result.assets![0].base64 as string;
        const binaryImage = base64ToUint8Array(base64);

        let body: Uint8Array | Blob;

        if (Platform.OS === "web") {
            body = binaryImage;
        } else {
            body = new Blob([binaryImage.buffer as ArrayBuffer], { type: "image/jpeg" });
        }

        // Get the SHA-1 digest of the binary image data
        const digest = Rusha.createHash()
            .update(binaryImage.buffer as ArrayBuffer)
            .digest("hex");

        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
            console.error("User not authenticated");
            throw new Error("User not authenticated");
        }
        console.log("user metadata:", user.user_metadata);
        const { data: userdata, error: usererror } = await supabase
            .from("users")
            .select("*")
            .eq("email", user.user_metadata.email)
            .single();
        if (usererror) {
            console.error("Error getting user:", usererror);
            throw new Error("Error getting user");
        }
        // console.log("userdata:", userdata);

        const detailsResponse = await fetch(`https://fishers-of-men.onrender.com/uploaddetails`);
        if (!detailsResponse.ok) {
            console.error("Failed to get upload details:", detailsResponse.status);
            throw new Error("Failed to get upload details");
        }

        const fileName =
            location +
            "/" +
            (location === "headers" ? "header" + userdata.id + ".jpeg" : "profile" + userdata.id + ".jpeg");
        console.log("fileName:", fileName);
        const details = await detailsResponse.json();

        if (replace) {
            // get fileid
            const listData = await fetch(`https://fishers-of-men.onrender.com/listfilenames?fileName=${fileName}`);
            if (!listData.ok) {
                console.error("Failed to get file id:", listData.status);
                throw new Error("Failed to get file id");
            }
            console.log("listData:", listData);

            let listDataJson = await listData.json();
            console.log("listDataJson:", listDataJson);

            // delete file (it may already be gone if an earlier upload failed partway)
            const existingFile = listDataJson.files?.[0];
            if (existingFile) {
                const deleteResponse = await fetch(`https://fishers-of-men.onrender.com/deletefile`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        fileName: fileName,
                        fileId: existingFile.fileId,
                    }),
                });
                if (!deleteResponse.ok) {
                    console.error("Failed to delete file:", deleteResponse.status);
                    throw new Error("Failed to delete file");
                }
            }
        }

        const uploadResponse = await fetch(details.uploadUrl, {
            method: "POST",
            headers: {
                Authorization: details.uploadAuthorizationToken,
                "X-Bz-File-Name": fileName,
                "Content-Type": "image/jpeg",
                "Content-Length": binaryImage.length.toString(),
                "X-Bz-Content-Sha1": digest,
            },
            body: body as BodyInit,
        });

        if (uploadResponse.ok) {
            const data = await uploadResponse.json();
            console.log("data from response:", data);
            const filelink = `https://f004.backblazeb2.com/file/fishersofmen/${data.fileName}`;

            // Add cache-busting query parameter
            const cacheBustedFilelink = `${filelink}?v=${Date.now()}`;

            try {
                const updateObject =
                    location === "headers" ? { coverurl: cacheBustedFilelink } : { imgurl: cacheBustedFilelink };
                const { data, error } = await supabase
                    .from("users")
                    .update(updateObject)
                    .eq("email", user.user_metadata.email)
                    .select();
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
            console.error("File upload failed:", uploadResponse.status);
            const body = await uploadResponse.json();
            console.log("uploadResponse:", body);
            // Handle the error here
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

export const prettyPrint = (obj: any) => {
    console.log(JSON.stringify(obj, null, 2));
};

export const CHURCH_PLACEHOLDER_IMAGE =
    "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png";

export const churchPhotoUrl = (church: Pick<Church, "photo_name">, maxWidth = 400) =>
    church.photo_name
        ? `https://places.googleapis.com/v1/${church.photo_name}/media?maxWidthPx=${maxWidth}&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}`
        : CHURCH_PLACEHOLDER_IMAGE;

export const openDirections = (church: Pick<Church, "lat" | "lng" | "name">) => {
    const url = Platform.select({
        ios: `maps://app?saddr=CURRENT_LOCATION&daddr=${church.lat},${church.lng}&q=${encodeURIComponent(
            church.name
        )}&dirflg=d`,
        android: `geo:${church.lat},${church.lng}?q=${church.lat},${church.lng}(${encodeURIComponent(church.name)})`,
        default: `https://www.google.com/maps/dir/?api=1&destination=${church.lat},${church.lng}`,
    });
    Linking.openURL(url).catch(() =>
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${church.lat},${church.lng}`)
    );
};

export const openExternal = (url: string) => {
    const withScheme = /^[a-z]+:/i.test(url) ? url : `https://${url}`;
    Linking.openURL(withScheme).catch(() => toastError("Couldn't open that link"));
};

// Alert.alert has no buttons on web, so fall back to the browser's confirm dialog there.
export function confirmAction(
    title: string,
    message: string,
    { confirmText = "OK", destructive = false }: { confirmText?: string; destructive?: boolean } = {}
): Promise<boolean> {
    if (Platform.OS === "web") return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
    return new Promise((resolve) =>
        Alert.alert(title, message, [
            { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
            { text: confirmText, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
        ])
    );
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

// Great-circle distance in miles.
export function distanceMiles(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.latitude - a.latitude);
    const dLng = toRad(b.longitude - a.longitude);
    const h =
        Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
    return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

export const formatMiles = (miles: number) =>
    miles < 0.1 ? "< 0.1 mi" : `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
