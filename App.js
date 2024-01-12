import 'react-native-gesture-handler';
import { AuthProvider } from './src/components/global/AuthProvider';
import { Routes } from './src/components/global/Routes.js';

export default function App() {
  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}