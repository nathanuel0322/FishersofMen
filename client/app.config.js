// Adds settings to app.json that come from the environment (client/.env locally, EAS environment
// variables for cloud builds) so keys aren't committed.
module.exports = ({ config }) => ({
    ...config,
    android: {
        ...config.android,
        config: {
            ...config.android?.config,
            // react-native-maps uses Google Maps on Android; without a key the map is blank
            googleMaps: { apiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
        },
    },
});
