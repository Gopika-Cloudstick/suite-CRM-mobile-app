import { useEffect } from "react";
import { ActivityIndicator, AppState, View } from "react-native";
import { syncAll, useHydrated } from "@/common/api/sync";
import { Stack } from "expo-router/js-stack";

import { HeaderHost } from "@/common/components/layout/HeaderHost";
import { useTheme } from "@/common/theme/ThemeProvider";
import { useAppDispatch } from "@/store/hooks";
import { startDueTransfers } from "@/modules/transfers/store/transferThunks";

export default function AppLayout() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const hydrated = useHydrated();
	// A transfer dated for a day that has come starts when the app opens.
	useEffect(() => { dispatch(startDueTransfers()); }, [dispatch]);
	// Coming back to the app reads the server again (at most once a minute), so what was added on the website shows up.
	useEffect(() => {
		let last = Date.now();
		const sub = AppState.addEventListener("change", (state) => {
			if (state !== "active" || Date.now() - last < 60000) return;
			last = Date.now();
			void syncAll().catch(() => {});
		});
		return () => sub.remove();
	}, []);
	// The header is rendered once, here, outside the stack, so it stays fixed while only the page
	// body slides in from the right and back out to the right on close.
	// The JS stack drives both directions itself (the native Android pop just swaps fragments).
	// Screens read branches, staff and permissions on mount, so nothing is mounted until the first load has landed.
	if (!hydrated) return (
		<View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
			<ActivityIndicator color={colors.primary} size="large" />
		</View>
	);
	return (
		<View style={{ flex: 1, backgroundColor: colors.bg }}>
			<HeaderHost />
			<View style={{ flex: 1 }}>
				<Stack
					screenOptions={{
						headerShown: false,
						animation: "slide_from_right",
						gestureEnabled: true,
						// Keep the page underneath mounted so the section visibly slides away over it.
						detachPreviousScreen: false,
						freezeOnBlur: false,
						cardStyle: { backgroundColor: colors.bg },
					}}
				/>
			</View>
		</View>
	);
}
