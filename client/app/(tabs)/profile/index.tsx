import React, { useContext, useState, useMemo, useRef, useCallback, useEffect } from "react";
import { Entypo } from "@expo/vector-icons";
import {
    Text,
    Image,
    View,
    TouchableOpacity,
    StyleSheet,
    Pressable,
    ActivityIndicator,
    ScrollView,
    useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync } from "expo-image-manipulator";
import BottomSheet from "@gorhom/bottom-sheet";
import * as FileSystem from "expo-file-system";
import { Ionicons } from "@expo/vector-icons";
import Sepline from "../../../assets/icons/sepline.svg";
import UploadIcon from "../../../assets/icons/uploadicon.svg";
import SettingsIcon from "../../../assets/icons/settingsicon.svg";
import LogoutIcon from "../../../assets/icons/logouticon.svg";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { AuthContext } from "../../../components/authentication/AuthProvider";
import { hideNavBar, showNavBar, toastError, uploadFileToBackblaze } from "../../../components/GlobalFunctions";
import { colorSet } from "../../../components/GlobalStyles";
import { fetchProfile } from "../../../components/profile/profiles";

export default function ProfileMain() {
    const { logout, user, setUser } = useContext(AuthContext);
    const [uploadingcover, setUploadingCover] = useState(false);
    const [uploadingpfp, setUploadingPFP] = useState(false);
    const [cover, setCover] = useState<string | null>(user?.coverurl ? user.coverurl : null);
    const [pfp, setPFP] = useState(user?.imgurl ? user?.imgurl : null);
    const { height, width } = useWindowDimensions();
    const navigation = useNavigation();
    const [stats, setStats] = useState<{ followers: number; following: number; pending: number } | null>(null);

    const bottomSheetRef = useRef<BottomSheet>(null);
    const snapPoints = useMemo(() => [0.1, "20%"], []);

    const pickImage = async (folder: string) => {
        let result = await ImagePicker.launchImageLibraryAsync({ quality: 0.5, base64: true });
        // console.log("pickerResult: " + pickerResult.assets[0].base64);
        if (!result.canceled) {
            handleImagePicked(result, folder);
        }
    };

    const handleImagePicked = async (result: ImagePicker.ImagePickerResult, folder: string) => {
        if (!user) return;
        try {
            if (folder === "headers") setUploadingCover(true);
            else setUploadingPFP(true);

            const existingUrl = folder === "profilepic" ? user.imgurl : user.coverurl;

            const uploadUrl = await uploadFileToBackblaze(result, folder, !!existingUrl);
            // uploadFileToBackblaze returns null on failure: keep the current image and tell the user
            if (!uploadUrl) {
                toastError("Upload failed, please try again.");
                return;
            }
            if (folder === "headers") {
                setCover(uploadUrl);
                setUser((prev) => (prev ? { ...prev, coverurl: uploadUrl } : prev));
            } else {
                setPFP(uploadUrl);
                setUser((prev) => (prev ? { ...prev, imgurl: uploadUrl } : prev));
            }
        } catch (e) {
            console.error(e);
            toastError("Upload failed, please try again.");
        } finally {
            if (folder === "headers") setUploadingCover(false);
            else setUploadingPFP(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            showNavBar(navigation, width);
        }, [width])
    );

    // follower counts and pending requests come from the follows table (refreshed whenever the tab is shown)
    useFocusEffect(
        useCallback(() => {
            if (!user?.id) return;
            fetchProfile(user.id)
                .then((profile) => {
                    if (profile)
                        setStats({
                            followers: profile.followers_count,
                            following: profile.following_count,
                            pending: profile.pending_requests_count ?? 0,
                        });
                })
                .catch(() => {});
        }, [user?.id])
    );

    return (
        <View style={{ flex: 1, backgroundColor: colorSet.primary1 }}>
            <ScrollView style={{ width: width, flexDirection: "column", minHeight: height }}>
                <View style={{ top: 0, flex: 1, flexDirection: "row", position: "absolute", width: "100%" }}>
                    <View className="flex flex-row-reverse items-center justify-between w-full px-4">
                        <TouchableOpacity
                            style={profilestyles.headerbuttons}
                            onPress={() => {
                                hideNavBar(navigation);
                                bottomSheetRef.current?.expand();
                                router.push("/(tabs)/profile/settings");
                            }}
                        >
                            <Entypo name="dots-three-vertical" size={27} color={"white"} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={profilestyles.headerbuttons}
                            onPress={() => router.push("/people")}
                            accessibilityLabel="Find people"
                        >
                            <Ionicons name="person-add-outline" size={24} color="white" />
                        </TouchableOpacity>
                    </View>
                    <Pressable
                        onPress={() => pickImage("headers")}
                        style={{
                            position: "absolute",
                            top: 0,
                            height: height * 0.175,
                            width: "100%",
                            zIndex: 1,
                            backgroundColor: colorSet.neutral11,
                            left: 0,
                        }}
                    >
                        {uploadingcover ? (
                            <ActivityIndicator color="#fff" animating size="large" />
                        ) : cover ? (
                            <Image source={{ uri: cover }} className="w-full absolute top-0 left-0 z-[999] h-full" />
                        ) : (
                            <View
                                style={{
                                    flex: 1,
                                    flexDirection: "row",
                                    justifyContent: "center",
                                    alignItems: "center",
                                    width: "100%",
                                    backgroundColor: colorSet.neutral11,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        top: 15,
                                    }}
                                >
                                    <UploadIcon />
                                    <Text style={{ marginLeft: 8, color: "white", fontSize: 20 }}>
                                        Upload your header
                                    </Text>
                                </View>
                            </View>
                        )}
                    </Pressable>
                </View>
                <View
                    className="flex-1 flex-col items-center w-full h-auto"
                    style={{ marginTop: height * 0.14, marginBottom: height * 0.0182857143 }}
                >
                    <View
                        className="w-full flex-1 flex-row content-center justify-center left-1"
                        style={{ top: height < 900 ? height * 0.0407608696 : "auto" }}
                    >
                        <View className="!w-1/5" style={[profilestyles.fpfpP, { top: -10 }]}>
                            <Text
                                style={{
                                    color: "white",
                                    fontSize: 20,
                                    paddingBottom: 4,
                                }}
                            >
                                {stats?.followers ?? 0}
                            </Text>
                            <Text className="" style={{ color: colorSet.secondary6, fontSize: 13 }}>
                                Followers
                            </Text>
                        </View>
                        <Pressable
                            style={[
                                profilestyles.fpfpP,
                                {
                                    marginHorizontal: width * 0.05,
                                    width: width * 0.3,
                                    backgroundColor: colorSet.neutral11,
                                    height: width * 0.3,
                                    borderRadius: 16,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    zIndex: 9999,
                                },
                            ]}
                            onPress={() => pickImage("profilepic")}
                            disabled={uploadingpfp}
                        >
                            {uploadingpfp ? (
                                <ActivityIndicator color="#fff" animating size="large" />
                            ) : pfp ? (
                                <Image
                                    style={{ width: width * 0.3, height: width * 0.3, borderRadius: 16 }}
                                    source={{ uri: pfp }}
                                />
                            ) : (
                                <Image
                                    source={require("../../../assets/images/blankpfp.png")}
                                    style={{
                                        width: width * 0.266666667,
                                        height: width * 0.266666667,
                                        borderRadius: 16,
                                    }}
                                />
                            )}
                        </Pressable>
                        <View
                            className="!w-1/5"
                            style={[
                                profilestyles.fpfpP,
                                {
                                    top: -10,
                                    width: width * 0.154666667,
                                },
                            ]}
                        >
                            <Text
                                style={{
                                    color: "white",
                                    fontSize: 20,
                                    paddingBottom: 4,
                                }}
                            >
                                {stats?.following ?? 0}
                            </Text>
                            <Text
                                style={[
                                    profilestyles.grays,
                                    {
                                        fontSize: 13,
                                    },
                                ]}
                            >
                                Following
                            </Text>
                        </View>
                    </View>
                    <View style={{ marginTop: height < 900 ? height * 0.06 : height * 0.0172786177 }}>
                        <Text style={{ color: "white", fontSize: 20 }}>{user?.name || user?.username}</Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => {
                            hideNavBar(navigation);
                            router.push("/(tabs)/profile/edit");
                        }}
                        style={{
                            backgroundColor: colorSet.red7,
                            paddingHorizontal: width * 0.05,
                            paddingVertical: height * 0.01,
                            borderRadius: 8,
                            marginTop: height * 0.015,
                        }}
                    >
                        <Text
                            className="!text-white"
                            style={[profilestyles.grays, { fontSize: 18, fontWeight: "600" }]}
                        >
                            Edit Profile
                        </Text>
                    </TouchableOpacity>
                    {stats && stats.pending > 0 && (
                        <TouchableOpacity
                            className="mt-3 rounded-xl px-4 py-2 flex-row items-center gap-2"
                            style={{ backgroundColor: colorSet.neutral11 }}
                            onPress={() => router.push("/follow-requests")}
                        >
                            <Ionicons name="person-add" size={16} color="white" />
                            <Text className="text-white">
                                {stats.pending} follow request{stats.pending === 1 ? "" : "s"}
                            </Text>
                        </TouchableOpacity>
                    )}
                    {user?.bio && (
                        <View className="text-secondary6 text-center w-3/4 mt-3 justify-center content-center">
                            <Text style={{ color: "white", textAlign: "center", fontSize: 15 }}>{user.bio}</Text>
                        </View>
                    )}
                    {/* <View style={[profilestyles.profilebuttons, {flex: 1, justifyContent: 'center',}]}>
            <Pressable
              onPress={() => [setFollowing(!following), console.log('following is ' + !following)]}
              style={[
                profilestyles.buttons, 
                {
                  flexDirection: 'row',
                  backgroundColor: following ? 'transparent' : colorSet.primary4,
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginRight: 4,
                  width: width * .434666667,
                  height: height > 900 ?  height * .0492610837 : height * .06,
                  borderWidth: 2,
                  borderColor: following ? colorSet.neutral5 : colorSet.primary4, 
                }
              ]}
            >
              <Text
                style={{
                  color: 'white',
                  textAlign: 'center',
                  fontSize: 15,
                }}
              >
                {following ? 'Following' : 'Follow'}
              </Text>
              {following ?
                <View
                  style={{
                    marginLeft: 8,
                    top: 0.5,
                  }}
                >
                  <ArrowDown />
                </View>
              : 
                <></>
              }
            </Pressable>
          </View> */}
                </View>
                <View
                    style={{
                        marginTop: "2.5%",
                        alignItems: "center",
                        // marginBottom: '10'
                    }}
                >
                    <Sepline width="100%" height={1} preserveAspectRatio="none" />
                </View>
            </ScrollView>
            <BottomSheet
                ref={bottomSheetRef}
                index={0}
                snapPoints={snapPoints}
                onAnimate={useCallback(
                    (fromIndex: number) => {
                        if (fromIndex === 1 && navigation.getState()?.index === 0) showNavBar(navigation, width);
                    },
                    [navigation, width]
                )}
                handleIndicatorStyle={{ backgroundColor: "white", width: width * 0.133333333 }}
                backgroundStyle={{ backgroundColor: colorSet.neutral11 }}
                // put at bottom of screen
                style={{ marginTop: 0, zIndex: 999 }}
            >
                <View style={{ flex: 1, alignItems: "flex-start", marginLeft: 27 }}>
                    <Pressable
                        style={profilestyles.bottomsheetpressables}
                        onPress={() => {
                            console.log("Settings pressed");
                            router.push("/(tabs)/profile/settings");
                            bottomSheetRef.current?.close();
                            hideNavBar(navigation);
                        }}
                    >
                        <SettingsIcon />
                        <Text style={profilestyles.bottomsheetpressablestext}>Settings</Text>
                    </Pressable>
                    <View style={{ left: 0, marginLeft: -27 }}>
                        <Sepline width={width} height={1} preserveAspectRatio="none" />
                    </View>
                    <Pressable
                        style={profilestyles.bottomsheetpressables}
                        onPress={() => {
                            (bottomSheetRef.current?.close(), logout());
                        }}
                    >
                        <LogoutIcon />
                        <Text style={[profilestyles.bottomsheetpressablestext, { color: colorSet.red7 }]}>Log Out</Text>
                    </Pressable>
                </View>
            </BottomSheet>
        </View>
    );
}

const profilestyles = StyleSheet.create({
    fpfpP: {
        width: 55,
        alignItems: "center",
        marginTop: "auto",
    },
    grays: {
        color: colorSet.secondary6,
        fontSize: 12,
    },
    bottomsheetpressables: {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        paddingVertical: 18,
        width: "100%",
    },
    bottomsheetpressablestext: {
        color: "white",
        fontSize: 18,
        fontWeight: "500",
        marginLeft: 13,
    },
    profilebuttons: {
        display: "flex",
        flexDirection: "row",
        justifyContent: "center",
        gap: 2.13333333,
        width: 100,
        marginTop: 28,
    },
    buttons: {
        borderRadius: 15,
        color: "#FFFFFF",
    },
    followbutton: {
        backgroundColor: colorSet.primary4,
        left: 21,
        borderColor: colorSet.primary4,
    },
    headerbuttons: {
        backgroundColor: colorSet.neutral11,
        width: 45,
        overflow: "hidden",
        height: 45,
        top: 40,
        borderRadius: 15,
        zIndex: 999,
        alignItems: "center",
        justifyContent: "center",
    },
});
