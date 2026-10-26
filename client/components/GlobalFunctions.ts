import { supabase } from "../supabase";
import Toast from "react-native-toast-message";
import * as ImagePicker from "expo-image-picker";

/** Matches the users.username check constraint. */
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/;

/** Lets the user choose a photo. Returns its JPEG data as base64, or null if they cancelled. */
export async function pickImage(aspect: [number, number]) {
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect,
        quality: 0.6,
        base64: true,
    });
    return result.canceled ? null : (result.assets[0].base64 ?? null);
}

/** Stores a JPEG in a public storage bucket and returns its URL. */
export async function uploadImage(bucket: "avatars" | "church-photos", path: string, base64: string) {
    const { error } = await supabase.storage
        .from(bucket)
        .upload(path, base64ToUint8Array(base64), { contentType: "image/jpeg", upsert: true });
    if (error) throw error;
    // Paths are reused, so a version parameter makes the new photo show instead of the cached one.
    return `${supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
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
