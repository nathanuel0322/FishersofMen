import React, { createContext, useCallback, useEffect, useState } from "react";

import { supabase } from "../../supabase";
import { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { toastError } from "../GlobalFunctions";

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
    // re-read the signed-in user's profile row
    refreshUser: () => Promise<void>;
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
    refreshUser: async () => {},
});

export const AuthProvider = ({ children }: React.PropsWithChildren<{}>) => {
    const [user, setUser] = useState<User | undefined | null>(null);
    const [username, setUsername] = useState("");
    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [churches, setChurches] = useState<Church[]>([]);
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<Session | undefined>(undefined);

    // The full profile row comes from get_my_user(): other users' rows only expose public columns.
    const loadUser = useCallback(async (authUser: SupabaseUser) => {
        const { data, error } = await supabase.rpc("get_my_user");
        if (error) console.error("Error loading profile:", error);
        setUser({ ...authUser, ...((data as Partial<User> | null) ?? {}) });
    }, []);

    const refreshUser = useCallback(async () => {
        const {
            data: { session: current },
        } = await supabase.auth.getSession();
        if (current) await loadUser(current.user);
    }, [loadUser]);

    useEffect(() => {
        // Fires INITIAL_SESSION right away, then on every sign-in/out and token refresh.
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, newSession) => {
            setSession(newSession ?? undefined);
            if (!newSession) {
                setUser(undefined);
                setLoading(false);
                return;
            }
            if (event === "TOKEN_REFRESHED") return;
            // supabase-js can deadlock if this callback awaits other Supabase calls, so load the
            // profile after it returns
            setTimeout(() => {
                loadUser(newSession.user).finally(() => setLoading(false));
            }, 0);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [loadUser]);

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
                refreshUser,
                logout: async () => {
                    // the auth listener clears the session and the router returns to the login screen
                    const { error } = await supabase.auth.signOut();
                    if (error) {
                        console.error("Error signing out:", error);
                        toastError(error.message);
                    }
                },
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
