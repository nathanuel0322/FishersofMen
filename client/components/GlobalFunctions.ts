import { supabase } from "../supabase";
import Toast from "react-native-toast-message";
import * as ImagePicker from "expo-image-picker";

/** Matches the users.username check constraint. */
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/;

export type ProfileImageKind = "avatar" | "cover";

/** Lets the user choose a photo for their profile. Returns its JPEG data as base64, or null if they cancelled. */
export async function pickProfileImage(kind: ProfileImageKind) {
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: kind === "avatar" ? [1, 1] : [3, 1],
        quality: 0.6,
        base64: true,
    });
    return result.canceled ? null : (result.assets[0].base64 ?? null);
}

/** Stores a photo at avatars/<user id>/<kind>.jpg and saves its URL on the profile. Returns the new URL. */
export async function uploadProfileImage(userId: string, kind: ProfileImageKind, base64: string) {
    const path = `${userId}/${kind}.jpg`;
    const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, base64ToUint8Array(base64), { contentType: "image/jpeg", upsert: true });
    if (uploadError) throw uploadError;

    // The path never changes, so a version parameter makes the new photo show instead of the cached one.
    const url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error: updateError } = await supabase
        .from("users")
        .update(kind === "avatar" ? { imgurl: url } : { coverurl: url })
        .eq("id", userId);
    if (updateError) throw updateError;
    return url;
}

function base64ToUint8Array(base64: string) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

export function toastSuccess(message: string) {
    Toast.show({ type: "success", text1: message });
}

export function toastError(message: string) {
    Toast.show({ type: "error", text1: message });
}
