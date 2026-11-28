import { useEffect } from "react";
import { View } from "react-native";
import { Stack } from "expo-router/js-stack";

import { HeaderHost } from "@/common/components/layout/HeaderHost";
import { useTheme } from "@/common/theme/ThemeProvider";
import { useAppDispatch } from "@/store/hooks";
import { startDueTransfers } from "@/modules/transfers/store/transferThunks";

export default function AppLayout() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	// A transfer dated for a day that has come starts when the app opens.
	useEffect(() => { dispatch(startDueTransfers()); }, [dispatch]);
	// The header is rendered once, here, outside the stack, so it stays fixed while only the page
	// body slides in from the right and back out to the right on close.
	// The JS stack drives both directions itself (the native Android pop just swaps fragments).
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
