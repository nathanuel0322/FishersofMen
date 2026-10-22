import { useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import CurrentLocationIcon from "../../assets/icons/currentlocation.svg";
import { AuthContext } from "../authentication/AuthProvider";
import { colorSet } from "../GlobalStyles";
import { churchPhotoUrl } from "../GlobalFunctions";
import ChurchCarousel from "./ChurchCarousel";
import useUserLocation from "./useUserLocation";
import { DEFAULT_CENTER, MapHandle, Region, ViewMapProps } from "./types";

// react-native-maps doesn't run on the web, so the site uses Leaflet loaded from a CDN.
const LEAFLET_VERSION = "1.9.4";
const CLOSE_ZOOM_LEVEL = 16;

let leafletPromise: Promise<any> | null = null;

function loadLeaflet(): Promise<any> {
    const w = window as any;
    if (w.L) return Promise.resolve(w.L);
    if (leafletPromise) return leafletPromise;
    leafletPromise = new Promise((resolve, reject) => {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
        document.head.appendChild(css);

        const script = document.createElement("script");
        script.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
        script.async = true;
        script.onload = () => resolve(w.L);
        script.onerror = () => {
            leafletPromise = null;
            reject(new Error("Couldn't load the map"));
        };
        document.body.appendChild(script);
    });
    return leafletPromise;
}

const escapeHtml = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function ViewMap({ mapView, scrollRef, churches, selectedIndex, onMarkerandCardPress }: ViewMapProps) {
    const { user } = useContext(AuthContext);
    const { location, locate } = useUserLocation();
    const { height, width } = useWindowDimensions();
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<any>(null);
    const markersRef = useRef<any>(null);
    const userMarkerRef = useRef<any>(null);
    const [failed, setFailed] = useState(false);
    const [ready, setReady] = useState(false);

    // Create the map once.
    useEffect(() => {
        if (!user || !containerRef.current || mapRef.current) return;
        let cancelled = false;
        loadLeaflet()
            .then((L) => {
                if (cancelled || !containerRef.current) return;
                const start = location ?? DEFAULT_CENTER;
                const map = L.map(containerRef.current, { zoomControl: false }).setView(
                    [start.latitude, start.longitude],
                    CLOSE_ZOOM_LEVEL - 2
                );
                L.control.zoom({ position: "topleft" }).addTo(map);
                L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
                    attribution:
                        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
                    subdomains: "abcd",
                    maxZoom: 20,
                }).addTo(map);
                markersRef.current = L.layerGroup().addTo(map);
                mapRef.current = map;

                const handle: MapHandle = {
                    animateToRegion: (region: Region, duration = 1000) =>
                        map.flyTo([region.latitude, region.longitude], CLOSE_ZOOM_LEVEL, {
                            duration: Math.max(duration, 250) / 1000,
                        }),
                };
                (mapView as React.MutableRefObject<MapHandle | null>).current = handle;
                setReady(true);
            })
            .catch(() => setFailed(true));

        return () => {
            cancelled = true;
        };
    }, [user]);

    useEffect(
        () => () => {
            mapRef.current?.remove();
            mapRef.current = null;
        },
        []
    );

    // Leaflet needs to be told when its container changes size.
    useEffect(() => {
        mapRef.current?.invalidateSize();
    }, [width, height, ready]);

    // Church markers.
    useEffect(() => {
        const L = (window as any).L;
        if (!ready || !L || !markersRef.current) return;
        markersRef.current.clearLayers();
        churches.forEach((church, index) => {
            const selected = index === selectedIndex;
            const icon = L.divIcon({
                className: "",
                iconSize: [40, 40],
                iconAnchor: [20, 40],
                html: `<div style="width:34px;height:34px;border-radius:17px;background:#fff;border:2px solid ${
                    selected ? colorSet.primary4 : "#fff"
                };display:flex;align-items:center;justify-content:center;box-shadow:1px 1px 3px rgba(0,0,0,.6);overflow:hidden">
                    <img src="${escapeHtml(churchPhotoUrl(church))}" alt="" style="width:28px;height:28px;border-radius:14px;object-fit:${
                        church.photo_name ? "cover" : "contain"
                    }"/></div>`,
            });
            L.marker([church.lat, church.lng], { icon, title: church.name, zIndexOffset: selected ? 1000 : 0 })
                .on("click", () => onMarkerandCardPress(church, index))
                .addTo(markersRef.current);
        });
    }, [ready, churches, selectedIndex]);

    // The user's own position.
    useEffect(() => {
        const L = (window as any).L;
        if (!ready || !L || !location) return;
        userMarkerRef.current?.remove();
        userMarkerRef.current = L.circleMarker([location.latitude, location.longitude], {
            radius: 8,
            color: "#fff",
            weight: 3,
            fillColor: colorSet.blue6,
            fillOpacity: 1,
        }).addTo(mapRef.current);
        mapRef.current.flyTo([location.latitude, location.longitude], CLOSE_ZOOM_LEVEL - 1, { duration: 1 });
    }, [ready, location?.latitude, location?.longitude]);

    if (!user)
        return (
            <View
                style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colorSet.primary1 }}
            >
                <ActivityIndicator size="large" />
            </View>
        );

    const mapHeight = height * 0.832;

    return (
        <View style={{ height: mapHeight, width }}>
            <div
                ref={containerRef}
                style={{
                    height: mapHeight,
                    width,
                    borderRadius: 20,
                    overflow: "hidden",
                    backgroundColor: colorSet.primary1,
                }}
            />
            {failed && (
                <View style={{ position: "absolute", top: "35%", width: "100%", alignItems: "center" }}>
                    <Text style={{ color: colorSet.secondary6 }}>The map couldn't load. Check your connection.</Text>
                </View>
            )}
            <TouchableOpacity
                style={{
                    position: "absolute",
                    top: 16,
                    right: 16,
                    height: 52,
                    width: 52,
                    borderRadius: 999,
                    backgroundColor: colorSet.neutral12,
                    justifyContent: "center",
                    alignItems: "center",
                    zIndex: 999,
                }}
                accessibilityLabel="Center on my location"
                onPress={async () => {
                    const coords = await locate();
                    if (coords)
                        mapRef.current?.flyTo([coords.latitude, coords.longitude], CLOSE_ZOOM_LEVEL, { duration: 1 });
                }}
            >
                <CurrentLocationIcon height={24} />
            </TouchableOpacity>
            <View
                style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: mapHeight,
                    zIndex: 500,
                    pointerEvents: "box-none",
                }}
            >
                <ChurchCarousel
                    churches={churches}
                    scrollRef={scrollRef}
                    selectedIndex={selectedIndex}
                    onCardPress={onMarkerandCardPress}
                    onSnap={(index) =>
                        mapRef.current?.flyTo([churches[index].lat, churches[index].lng], CLOSE_ZOOM_LEVEL, {
                            duration: 0.35,
                        })
                    }
                />
            </View>
        </View>
    );
}
