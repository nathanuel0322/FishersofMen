import { Linking } from "react-native";

// Set these in client/.env (see .env.example) and in your EAS environment before shipping:
// App Store Connect and Google Play both require a privacy policy URL, and the App Store requires
// terms users agree to for apps with user-generated content. Drafts live in docs/.
export const PRIVACY_POLICY_URL = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL;
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL;

export function openLegalLink(url: string | undefined) {
    if (url) Linking.openURL(url).catch((err) => console.error("Couldn't open link:", err));
}
