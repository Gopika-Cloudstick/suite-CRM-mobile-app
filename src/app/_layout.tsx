import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Provider } from "react-redux";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ThemeProvider, useTheme } from "@/common/theme/ThemeProvider";
import { useAppSelector } from "@/store/hooks";
import { store } from "@/store";

function Navigator() {
	const { colors } = useTheme();
	const signedIn = useAppSelector((s) => s.settings.signedIn);
	return (
		<>
			<StatusBar style="light" />
			<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
				<Stack.Protected guard={!signedIn}>
					<Stack.Screen name="login" options={{ animation: "fade" }} />
				</Stack.Protected>
				<Stack.Protected guard={signedIn}>
					<Stack.Screen name="(app)" />
				</Stack.Protected>
			</Stack>
		</>
	);
}

export default function RootLayout() {
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SafeAreaProvider>
				<Provider store={store}>
					<ThemeProvider>
						<Navigator />
					</ThemeProvider>
				</Provider>
			</SafeAreaProvider>
		</GestureHandlerRootView>
	);
}
