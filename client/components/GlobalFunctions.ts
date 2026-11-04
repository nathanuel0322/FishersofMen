import { supabase } from "../supabase";
import { Buffer } from "buffer";
import { Platform } from "react-native";
import Rusha from "rusha";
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
        console.log("replace:", replace);
        // Convert the image data from Base64 to binary
        const base64 = result.assets![0].base64 as string;
        
// Convert the image data from Base64 -> Uint8Array
const binaryImage = base64ToUint8Array(base64);

        // fetch accepts raw bytes on every platform. On native, React Native base64-encodes them for the
        // network layer. Don't wrap them in a Blob: RN's Blob throws on ArrayBuffer/typed-array parts.
        const body = binaryImage as unknown as BodyInit;

        // Get the SHA-1 digest of the binary image data (Rusha accepts typed arrays at runtime)
        const digest = Rusha.createHash()
            .update(binaryImage as unknown as ArrayBuffer)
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

            // delete file
            console.log("fileName:", fileName, "fileId:", listDataJson.files[0].fileId);
            const deleteResponse = await fetch(`https://fishers-of-men.onrender.com/deletefile`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    fileName: fileName,
                    fileId: listDataJson.files[0].fileId,
                }),
            });
            if (!deleteResponse.ok) {
                console.error("Failed to delete file:", deleteResponse.status);
                throw new Error("Failed to delete file");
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
            body,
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
