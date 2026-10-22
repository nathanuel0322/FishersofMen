import { useContext } from "react";
import { Redirect } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";

// "/" has no screen of its own: send people to the map or to sign-in.
export default function Index() {
    const { session } = useContext(AuthContext);
    return <Redirect href={session ? "/(tabs)/maps" : "/email-login"} />;
}
