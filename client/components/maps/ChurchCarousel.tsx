import { RefObject, useContext } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { FlatList } from "react-native-gesture-handler";
import { FontAwesome } from "@expo/vector-icons";
import { router } from "expo-router";
import { AuthContext } from "../authentication/AuthProvider";
import { churchPhotoUrl, distanceMiles, formatMiles } from "../GlobalFunctions";
import { colorSet } from "../GlobalStyles";
import { Church } from "../types";

// Horizontal, snapping list of church cards shown over the bottom of the map.
export default function ChurchCarousel({
    churches,
    scrollRef,
    selectedIndex,
    onCardPress,
    onSnap,
}: {
    churches: Church[];
    scrollRef: RefObject<FlatList<Church> | null>;
    selectedIndex: number | null;
    onCardPress: (church: Church, index: number) => void;
    onSnap: (index: number) => void;
}) {
    const { height, width } = useWindowDimensions();
    const { location, membership } = useContext(AuthContext);

    const CARD_HEIGHT = Math.max(height / 14, 64);
    const CARD_WIDTH = Math.min((height / 3 - 50) * 1.2, width - 60);
    const ITEM_LENGTH = CARD_WIDTH + 20;

    return (
        <FlatList
            ref={scrollRef}
            data={churches}
            horizontal
            keyExtractor={(item) => item.id.toString()}
            initialNumToRender={Math.min(10, churches.length)}
            showsHorizontalScrollIndicator={false}
            snapToInterval={ITEM_LENGTH}
            decelerationRate="fast"
            style={[styles.scrollView, { width }]}
            contentContainerStyle={{ paddingHorizontal: (width - CARD_WIDTH) / 2 - 10 }}
            getItemLayout={(_, index) => ({ length: ITEM_LENGTH, offset: ITEM_LENGTH * index, index })}
            onMomentumScrollEnd={(e) => {
                const index = Math.round(e.nativeEvent.contentOffset.x / ITEM_LENGTH);
                if (index >= 0 && index < churches.length) onSnap(index);
            }}
            onScrollToIndexFailed={(info) => {
                const offset = Math.max(0, info.averageItemLength * info.index);
                scrollRef.current?.scrollToOffset({ offset, animated: true });
            }}
            renderItem={({ item: church, index }) => {
                const isHome = membership?.status === "active" && membership.church_id === church.id;
                return (
                    <TouchableOpacity
                        style={[
                            styles.card,
                            { height: CARD_HEIGHT, width: CARD_WIDTH },
                            index === selectedIndex && { borderColor: colorSet.primary4, borderWidth: 2 },
                        ]}
                        onPress={() => onCardPress(church, index)}
                    >
                        {/* if photo reference is undefined, use icon, which is a square, so also alter styles */}
                        <Image
                            source={{ uri: churchPhotoUrl(church) }}
                            style={
                                church.photo_name
                                    ? styles.cardImage
                                    : [
                                          styles.cardImage,
                                          { borderRadius: 70, width: 40, height: 40, flex: 0, marginLeft: "2%" },
                                      ]
                            }
                            resizeMode="cover"
                        />
                        <View style={styles.textContent}>
                            <Text numberOfLines={1} style={styles.cardtitle}>
                                {church.name}
                            </Text>
                            <Text numberOfLines={1} style={styles.cardAddress}>
                                {church.formatted_address}
                            </Text>
                            {(location || isHome) && (
                                <Text numberOfLines={1} style={styles.cardMeta}>
                                    {[
                                        isHome && "Your church",
                                        location &&
                                            formatMiles(
                                                distanceMiles(location, {
                                                    latitude: church.lat,
                                                    longitude: church.lng,
                                                })
                                            ),
                                    ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </Text>
                            )}
                        </View>
                        <TouchableOpacity
                            style={styles.openButton}
                            accessibilityLabel={`Open ${church.name}`}
                            onPress={() => router.push(`/church/${church.id}`)}
                        >
                            <FontAwesome name="arrow-right" size={22} color="white" />
                        </TouchableOpacity>
                    </TouchableOpacity>
                );
            }}
        />
    );
}

const styles = StyleSheet.create({
    scrollView: {
        position: "absolute",
        bottom: "12.5%",
        left: 0,
        right: 0,
        paddingVertical: 10,
    },
    cardImage: {
        flex: 2,
        width: "100%",
        height: "100%",
        alignSelf: "center",
        borderRadius: 12,
    },
    card: {
        padding: 10,
        elevation: 2,
        backgroundColor: "#FFF",
        marginHorizontal: 10,
        shadowColor: "#000",
        shadowRadius: 5,
        shadowOpacity: 0.3,
        shadowOffset: { width: 2, height: -2 },
        overflow: "hidden",
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        columnGap: 10,
    },
    textContent: {
        flex: 5,
    },
    cardtitle: {
        fontSize: 13,
        fontWeight: "bold",
        textAlign: "center",
    },
    cardAddress: {
        fontSize: 12,
        color: "#444",
        textAlign: "center",
    },
    cardMeta: {
        fontSize: 11,
        color: colorSet.primary4,
        fontWeight: "600",
        textAlign: "center",
        marginTop: 2,
    },
    openButton: {
        backgroundColor: colorSet.primary1,
        borderRadius: 10,
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },
});
