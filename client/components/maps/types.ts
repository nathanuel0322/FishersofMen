import { RefObject } from "react";
import { FlatList } from "react-native-gesture-handler";
import { Church } from "../types";

export interface Region {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
}

// The part of react-native-maps' MapView the screen uses; the web map implements the same thing.
export interface MapHandle {
    animateToRegion(region: Region, duration?: number): void;
}

export interface ViewMapProps {
    mapView: RefObject<MapHandle | null>;
    scrollRef: RefObject<FlatList<Church> | null>;
    churches: Church[];
    selectedIndex: number | null;
    onMarkerandCardPress: (marker: Church, index: number) => void;
}

export const CLOSE_ZOOM = { latitudeDelta: 0.004757, longitudeDelta: 0.006866 };

// New York City, used until we know where the user is.
export const DEFAULT_CENTER = { latitude: 40.73061, longitude: -73.935242 };
