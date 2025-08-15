import "react-native-gesture-handler";
import { AuthProvider } from "./components/authentication/AuthProvider.jsx";
import { Routes } from "./components/global/Routes.js";

export default function App() {
    return (
        <AuthProvider>
            <Routes />
        </AuthProvider>
    );
}
