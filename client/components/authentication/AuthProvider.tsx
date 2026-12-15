import React, { createContext, useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import { supabase } from "../../supabase";
import { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { toastError } from "../GlobalFunctions";

export interface Profile {
    id: string;
    username: string;
    name: string | null;
    bio: string | null;
    imgurl: string | null;
    coverurl: string | null;
    private: boolean;
    favorites: number[];
    church_id: number | null;
    /** Churches this user manages. */
    admin_church_ids: number[];
}

export type User = SupabaseUser & Profile;

export interface Church {
    id: number;
    lat: number;
    lng: number;
    name: string;
    formatted_address: string | null;
    denomination: string | null;
    website: string | null;
    phone: string | null;
    photo_url: string | null;
    about: string | null;
    service_times: string | null;
    verified: boolean;
}

interface AuthContextType {
    user: User | null;
    session: Session | null;
    loading: boolean;
    /** Re-reads the signed-in user's profile row, e.g. after editing it. */
    refreshUser: () => Promise<void>;
    /** Applies a local change to the profile without a round trip (the caller has already saved it). */
    updateUser: (changes: Partial<Profile>) => void;
    logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
    user: null,
    session: null,
    loading: true,
    refreshUser: async () => {},
    updateUser: () => {},
    logout: async () => {},
});

/** The user's profile, or null if their account no longer exists. Throws if it can't be loaded. */
async function fetchProfile(id: string) {
    const { data, error } = await supabase.from("users").select("*, church_admins(church_id)").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { church_admins, ...profile } = data as Omit<Profile, "admin_church_ids"> & {
        church_admins: { church_id: number }[];
    };
    return { ...profile, admin_church_ids: church_admins.map((admin) => admin.church_id) };
}

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Supabase warns against awaiting its own calls inside onAuthStateChange, so the listener only records the session
    // and the effect below loads the profile.
    useEffect(() => {
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, newSession) => {
            setSession(newSession);
            if (!newSession) {
                setUser(null);
                setLoading(false);
            }
        });
        return () => subscription.unsubscribe();
    }, []);

    // Password reset emails link back into the app with a session in the URL fragment. Listening here, rather than
    // on the reset screen, catches links that arrive before that screen mounts.
    useEffect(() => {
        const handleUrl = (url: string | null | undefined) => {
            const params = new URLSearchParams(url?.split("#")[1] ?? "");
            const accessToken = params.get("access_token");
            const refreshToken = params.get("refresh_token");
            if (params.get("error_description")) toastError("That link is invalid or has expired. Please request a new one.");
            else if (accessToken && refreshToken)
                supabase.auth
                    .setSession({ access_token: accessToken, refresh_token: refreshToken })
                    .then(({ error }) => error && toastError("That link is invalid or has expired. Please request a new one."));
        };
        Linking.getInitialURL().then(handleUrl);
        const subscription = Linking.addEventListener("url", ({ url }) => handleUrl(url));
        return () => subscription.remove();
    }, []);

    const authUser = session?.user;
    useEffect(() => {
        if (!authUser) return;
        let cancelled = false;
        fetchProfile(authUser.id)
            .then((profile) => {
                if (cancelled) return;
                if (profile) setUser({ ...authUser, ...profile });
                // The account was deleted (e.g. from another device), so this saved session is stale.
                else supabase.auth.signOut({ scope: "local" });
            })
            .catch((error) => {
                if (cancelled) return;
                console.error("Error fetching profile:", error);
                toastError("Couldn't load your profile. Please try again.");
                // Without a profile the app shows the login screen, and this effect only runs again when the
                // user changes, so drop the session: signing in again then loads the profile.
                supabase.auth.signOut({ scope: "local" });
            })
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [authUser?.id]);

    const refreshUser = useCallback(async () => {
        if (!authUser) return;
        try {
            const profile = await fetchProfile(authUser.id);
            if (profile) setUser({ ...authUser, ...profile });
        } catch (error) {
            console.error("Error refreshing profile:", error);
        }
    }, [authUser]);

    const updateUser = useCallback((changes: Partial<Profile>) => {
        setUser((current) => (current ? { ...current, ...changes } : current));
    }, []);

    const logout = useCallback(async () => {
        const { error } = await supabase.auth.signOut();
        if (error) toastError(error.message);
    }, []);

    return (
        <AuthContext.Provider value={{ user, session, loading, refreshUser, updateUser, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
