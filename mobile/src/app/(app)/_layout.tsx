import { Stack } from "expo-router";

import { useTheme } from "@/common/theme/ThemeProvider";

export default function AppLayout() {
	const { colors } = useTheme();
	// Android's default transition is a fade/zoom, so pages seem to appear and vanish.
	// Force a real horizontal slide in from the right on open and out to the right on close.
	return (
		<Stack
			screenOptions={{
				headerShown: false,
				animation: "slide_from_right",
				animationDuration: 280,
				gestureEnabled: true,
				fullScreenGestureEnabled: true,
				contentStyle: { backgroundColor: colors.bg },
			}}
		/>
	);
}
