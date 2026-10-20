import { useCallback, useContext } from "react";
import * as Location from "expo-location";
import { AuthContext } from "../authentication/AuthProvider";
import { toastError } from "../GlobalFunctions";

// Asks for location permission (if needed) and stores the result in AuthContext.
export default function useUserLocation() {
    const { location, setLocation } = useContext(AuthContext);

    const locate = useCallback(
        async ({ quiet = false } = {}) => {
            try {
                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== "granted") {
                    if (!quiet) toastError("Location permission denied. Please enable location services to continue.");
                    return null;
                }
                const { coords } = await Location.getCurrentPositionAsync({});
                const next = { latitude: coords.latitude, longitude: coords.longitude };
                setLocation(next);
                return next;
            } catch (e) {
                console.error("Error getting location:", e);
                if (!quiet) toastError("Couldn't get your location");
                return null;
            }
        },
        [setLocation]
    );

    return { location, locate };
}
