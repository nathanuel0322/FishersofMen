import { Linking, ScrollView, Text } from "react-native";

// Replace with the address you'll answer reports and privacy requests from before submitting to the App Store.
const CONTACT_EMAIL = "support@example.com";

const sections: { heading: string; body: string }[] = [
    {
        heading: "Community Guidelines",
        body:
            "Fishers of Men is a place to encourage one another (Hebrews 10:24–25). Harassment, hate speech, sexual or violent content, spam, scams, and impersonation are not allowed — there is zero tolerance for objectionable content or abusive users. " +
            "Every post, comment and profile can be reported, and any user can be blocked. We review reports within 24 hours and remove content or accounts that break these rules.",
    },
    {
        heading: "Terms of Use",
        body:
            "You must be at least 13 years old to use Fishers of Men. You're responsible for what you post and grant us permission to display it to members of your church. " +
            "We may remove content or suspend accounts that violate the Community Guidelines. The app is provided as-is, without warranties.",
    },
    {
        heading: "Privacy Policy",
        body:
            "We store your email (to sign you in), your username, name, bio and photos, your church and saved churches, and the posts, comments, likes and follows you create. " +
            "Your location is used only on your device to center the map — it is never sent to or stored on our servers. " +
            "We don't sell your data, show ads, or track you across other apps. You can delete your account and all of its data at any time from Settings → Account.",
    },
    {
        heading: "Map Data",
        body: "Church locations are © OpenStreetMap contributors, available under the Open Database License.",
    },
];

export default function Legal() {
    return (
        <ScrollView className="bg-primary1" contentContainerClassName="px-5 py-4 gap-2 pb-16">
            {sections.map((section) => (
                <Text key={section.heading} className="text-secondary6 text-base leading-6 mb-4">
                    <Text className="text-white text-lg font-semibold">{section.heading}</Text>
                    {"\n"}
                    {section.body}
                </Text>
            ))}
            <Text className="text-secondary6 text-base">
                Questions or requests:{" "}
                <Text className="text-accent1" onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)}>
                    {CONTACT_EMAIL}
                </Text>
            </Text>
        </ScrollView>
    );
}
