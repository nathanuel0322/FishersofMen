import React, { createContext, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import { Alert, useWindowDimensions } from "react-native";
import { supabase } from "../../supabase";
import { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { toastError } from "../GlobalFunctions";
import { colorSet } from "../GlobalStyles";

interface User extends SupabaseUser {
    email?: string;
    coverurl?: string;
    imgurl?: string;
    // legacy arrays; follows now live in the follows table (see components/profile/profiles.ts)
    followers?: string[];
    following?: string[];
    name?: string;
    username?: string;
    bio?: string;
    blocked?: string[];
    private?: boolean;
    favorites?: number[];
    church_id?: number | string | null;
}

export interface Church {
    id: number;
    lat: number;
    lng: number;
    name: string;
    photo_name: string;
    formatted_address: string;
    // editable by church admins (see supabase/migrations)
    description?: string | null;
    website?: string | null;
    phone?: string | null;
    service_times?: string | null;
}

interface AuthContextType {
    user: User | undefined | null;
    setUser: React.Dispatch<React.SetStateAction<User | undefined | null>>;
    username: string;
    setUsername: React.Dispatch<React.SetStateAction<string>>;
    location: { latitude: number; longitude: number } | null;
    setLocation: React.Dispatch<React.SetStateAction<{ latitude: number; longitude: number } | null>>;
    churches: Church[];
    setChurches: React.Dispatch<React.SetStateAction<Church[]>>;
    session: Session | undefined;
    setSession: React.Dispatch<React.SetStateAction<Session | undefined>>;
    loading: boolean;
    setLoading: React.Dispatch<React.SetStateAction<boolean>>;
    logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
    user: undefined,
    setUser: () => {},
    username: "",
    setUsername: () => {},
    location: null,
    setLocation: () => {},
    loading: true,
    setLoading: () => {},
    churches: [],
    setChurches: () => {},
    session: undefined,
    setSession: () => {},
    logout: async () => {},
});

export const AuthProvider = ({ children }: React.PropsWithChildren<{}>) => {
    const [user, setUser] = useState<User | undefined | null>(null);
    const [username, setUsername] = useState("");
    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [churches, setChurches] = useState<Church[]>([]);
    const { width } = useWindowDimensions();
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<Session | undefined>(undefined);
    // const didRun = useRef(false);

    // console.log("AuthProvider mounted");

    // useEffect(() => {
    //     console.log("AuthProvider effect ran");
    // }, []);

    useEffect(() => {
        (async () => {
            // if (didRun.current) return;
            // didRun.current = true;
            try {
                const {
                    data: { session: fetched_session },
                    error: sessionerror,
                } = await supabase.auth.getSession();
                if (sessionerror) {
                    console.error("Error getting session:", sessionerror);
                    toastError("Error fetching session, please try again later");
                    setLoading(false);
                    return;
                }
                if (fetched_session) {
                    // console.log("setting session in layout to:", session);
                    // also concatenate the user data in the users table
                    const { data: userdata, error: usererror } = await supabase
                        .from("users")
                        .select("*")
                        .eq("id", fetched_session.user.id)
                        .single();
                    if (usererror) console.error("Error fetching user data in getSession:", usererror);
                    setUser({ ...fetched_session.user, ...(userdata && userdata) });
                    setSession(fetched_session);
                } else {
                    // 2nd line
                    console.log("session false and setting loading to false");
                    setUser(undefined);
                    setSession(undefined);
                }
                setLoading(false);
            } catch (err) {
                console.error(err);
                setLoading(false);
            }
        })();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, session) => {
            if (session) {
                // console.log("setting session in auth state change to:", session);
                // also concatenate the user data in the users table
                const { data: userdata, error: usererror } = await supabase
                    .from("users")
                    .select("*")
                    .eq("id", session.user.id)
                    .single();
                if (usererror) console.error("Error fetching user data in onAuthStateChange:", usererror);
                setUser({ ...session.user, ...(userdata && userdata) });
                setSession(session);
                // router.replace("/(tabs)");
            } else {
                // 3rd  line
                console.log("no session in auth state change");
                setUser(undefined);
                setSession(undefined);
            }
            setLoading(false);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    // useEffect(() => {
    //     console.log("loading set to:", loading);
    // }, [loading]);

    return (
        <AuthContext.Provider
            value={{
                user,
                setUser,
                username,
                setUsername,
                location,
                setLocation,
                loading,
                setLoading,
                churches,
                setChurches,
                session,
                setSession,
                logout: async () => {
                    await supabase.auth.signOut().then(async (val) => {
                        if (val.error) {
                            console.error(val.error);
                            Alert.alert(`${val.error.message}`);
                        } else {
                            console.log("Signed out!");
                            Alert.alert("Signed out!", "", [
                                { text: "OK", onPress: () => console.log("User account signed out!") },
                            ]);
                        }
                    });
                },
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
