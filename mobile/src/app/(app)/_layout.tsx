import { View } from "react-native";
import { Stack } from "expo-router/js-stack";

import { HeaderHost } from "@/common/components/layout/HeaderHost";
import { useTheme } from "@/common/theme/ThemeProvider";

export default function AppLayout() {
	const { colors } = useTheme();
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
