import React, { createContext, useEffect, useState } from "react";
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
    followers?: string[];
    following?: string[];
    name?: string;
    bio?: string;
}

interface AuthContextType {
    user: User | undefined | null;
    setUser: React.Dispatch<React.SetStateAction<User | undefined | null>>;
    username: string;
    setUsername: React.Dispatch<React.SetStateAction<string>>;
    location: { latitude: number; longitude: number } | null;
    setLocation: React.Dispatch<React.SetStateAction<{ latitude: number; longitude: number } | null>>;
    churches: any[];
    setChurches: React.Dispatch<React.SetStateAction<any[]>>;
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
    logout: async () => {},
});

export const AuthProvider = ({ children }: React.PropsWithChildren<{}>) => {
    const [user, setUser] = useState<User | undefined | null>(null);
    const [username, setUsername] = useState("");
    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [churches, setChurches] = useState([]);
    const { width } = useWindowDimensions();
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<Session | undefined>(undefined);

    useEffect(() => {
        (async () => {
            const {
                data: { session },
                error: sessionerror,
            } = await supabase.auth.getSession();
            if (sessionerror) {
                console.error("Error getting session:", sessionerror);
                toastError("Error fetching session, please try again later");
                return;
            }
            if (session) {
                console.log("setting session in layout to:", session);
                setSession(session);
                // also concatenate the user data in the users table
                const { data: userdata, error: usererror } = await supabase
                    .from("users")
                    .select("*")
                    .eq("id", session.user.id)
                    .single();
                if (usererror) console.error("Error fetching user data in getSession:", usererror);
                setUser({ ...session.user, ...(userdata && userdata) });
                setLoading(false);
            } else {
                console.log("session false and setting loading to false");
                setLoading(false);
            }
        })();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, session) => {
            try {
                if (session) {
                    console.log("setting session in auth state change to:", session);
                    setSession(session);
                    // also concatenate the user data in the users table
                    const { data: userdata, error: usererror } = await supabase
                        .from("users")
                        .select("*")
                        .eq("id", session.user.id)
                        .single();
                    if (usererror) console.error("Error fetching user data in onAuthStateChange:", usererror);
                    setUser({ ...session.user, ...(userdata && userdata) });
                    // router.replace("/(tabs)");
                } else {
                    setUser(undefined);
                    setLoading(false);
                }
            } catch (error) {
                console.error("Error during auth state change:", error);
                setLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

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
