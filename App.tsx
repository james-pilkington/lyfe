import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { AntDesign } from '@expo/vector-icons';
import { AuthProvider } from './src/context/AuthContext';
import { DataProvider } from './src/context/DataContext';
import { Dashboard } from './src/screens/Dashboard';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    ...AntDesign.font,
  });

  // On web, fonts load via CSS — no need to gate rendering.
  // On native, wait until loaded (or bail on error so we don't hang).
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <DataProvider>
            <StatusBar style="light" />
            <Dashboard />
          </DataProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
