import { Stack } from "expo-router";
import { CartProvider } from "../context/CartContext";
import { useFonts } from "expo-font";
import { 
  Inter_500Medium, 
  Inter_700Bold, 
  Inter_800ExtraBold 
} from "@expo-google-fonts/inter";
import { 
  Nunito_400Regular, 
  Nunito_600SemiBold, 
  Nunito_700Bold 
} from "@expo-google-fonts/nunito";
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_500Medium,
    Inter_700Bold,
    Inter_800ExtraBold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <CartProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </CartProvider>
    </GestureHandlerRootView>
  );
}

