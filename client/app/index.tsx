import { useContext } from "react";
import { Redirect } from "expo-router";
import { AuthContext } from "@/components/authentication/AuthProvider";

export default function Index() {
    const { user } = useContext(AuthContext);
    return <Redirect href={user ? "/maps" : "/email-login"} />;
}
