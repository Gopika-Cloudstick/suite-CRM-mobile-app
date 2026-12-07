import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Provider } from "react-redux";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ThemeProvider, useTheme } from "@/common/theme/ThemeProvider";
import { useAppSelector } from "@/store/hooks";
import { store } from "@/store";
import { restoreServerSession } from "@/common/api/auth";
import { restoreTheme } from "@/common/theme/themePref";

// Keep the native splash up (same navy) until the saved session is read, so no blank screen shows.
SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigator() {
	const { colors, dark } = useTheme();
	const signedIn = useAppSelector((s) => s.settings.signedIn);
	// The window shows behind the Android navigation bar: match the login panel, then the app background.
	const windowColor = colors.bg;
	useEffect(() => { SystemUI.setBackgroundColorAsync(windowColor).catch(() => {}); }, [windowColor]);
	return (
		<View style={{ flex: 1, backgroundColor: windowColor }}>
			<StatusBar style={dark ? "light" : "dark"} />
			<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
				<Stack.Protected guard={!signedIn}>
					<Stack.Screen name="login" options={{ animation: "fade" }} />
				</Stack.Protected>
				<Stack.Protected guard={signedIn}>
					<Stack.Screen name="(app)" options={{ animation: "fade" }} />
				</Stack.Protected>
			</Stack>
		</View>
	);
}

export default function RootLayout() {
	// Hold the first screen until the accounts saved on this device are loaded, so sign-in always
	// checks the latest password (never the built-in demo one).
	const [ready, setReady] = useState(false);
	useEffect(() => {
		// The saved theme is read together with the saved login, and the first screen waits for both, so it never shows in light first.
		Promise.allSettled([restoreTheme(), restoreServerSession()]).finally(() => {
			setReady(true);
			SplashScreen.hideAsync().catch(() => {});
		});
	}, []);
	if (!ready) return <View style={{ flex: 1, backgroundColor: "#0a0a45" }} />;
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
