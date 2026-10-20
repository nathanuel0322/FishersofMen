import React, { createContext, useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { toastError, toastSuccess } from "../GlobalFunctions";
import { Church, Membership } from "../types";
import { checkIsPlatformAdmin, fetchMembership } from "../data/churches";

export type { Church } from "../types";

export interface User extends SupabaseUser {
    email?: string;
    username?: string;
    coverurl?: string;
    imgurl?: string;
    name?: string;
    bio?: string;
    private?: boolean;
    favorites?: number[];
    church_id?: string;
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
    // The signed-in user's home church membership (active or pending), if any.
    membership: Membership | null;
    refreshMembership: () => Promise<void>;
    // Re-reads the users row, e.g. after editing the profile.
    refreshUser: () => Promise<void>;
    isPlatformAdmin: boolean;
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
    membership: null,
    refreshMembership: async () => {},
    refreshUser: async () => {},
    isPlatformAdmin: false,
    logout: async () => {},
});

export const AuthProvider = ({ children }: React.PropsWithChildren<{}>) => {
    const [user, setUser] = useState<User | undefined | null>(null);
    const [username, setUsername] = useState("");
    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [churches, setChurches] = useState<Church[]>([]);
    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState<Session | undefined>(undefined);
    const [membership, setMembership] = useState<Membership | null>(null);
    const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
    const userId = session?.user.id;

    useEffect(() => {
        supabase.auth
            .getSession()
            .then(({ data: { session: fetched_session }, error }) => {
                if (error) {
                    console.error("Error getting session:", error);
                    toastError("Error fetching session, please try again later");
                }
                setSession(fetched_session ?? undefined);
            })
            .catch((err) => console.error(err))
            .finally(() => setLoading(false));

        // Don't await other supabase calls in here: supabase-js can deadlock. The effects below react instead.
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, newSession) => {
            setSession(newSession ?? undefined);
            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    const refreshUser = useCallback(async () => {
        if (!session) return;
        // also concatenate the user data in the users table
        const { data: userdata, error: usererror } = await supabase
            .from("users")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle();
        if (usererror) console.error("Error fetching user data:", usererror);
        setUser({ ...session.user, ...(userdata ?? {}) });
        if (userdata?.username) setUsername(userdata.username);
    }, [session]);

    const refreshMembership = useCallback(async () => {
        if (!userId) return;
        try {
            setMembership(await fetchMembership(userId));
        } catch (e) {
            // Most likely the database migration hasn't been run yet.
            console.error("Error fetching church membership:", e);
        }
    }, [userId]);

    useEffect(() => {
        if (!session) {
            setUser(undefined);
            setMembership(null);
            setIsPlatformAdmin(false);
            return;
        }
        refreshUser();
    }, [session?.access_token]);

    useEffect(() => {
        if (!userId) return;
        refreshMembership();
        checkIsPlatformAdmin().then(setIsPlatformAdmin);
    }, [userId]);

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
                membership,
                refreshMembership,
                refreshUser,
                isPlatformAdmin,
                logout: async () => {
                    const { error } = await supabase.auth.signOut();
                    if (error) toastError(error.message);
                    else toastSuccess("Signed out!");
                },
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
