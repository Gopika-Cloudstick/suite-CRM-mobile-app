import { Easing, View } from "react-native";
import { CardStyleInterpolators, Stack } from "expo-router/js-stack";

import { TabBar } from "@/common/components/layout/TabBar";
import { useTheme } from "@/common/theme/ThemeProvider";

// One timing spec for both directions. The built-in bottom-sheet preset closes with a 150ms fade on Android,
// which made More vanish instead of sliding back down.
const SLIDE = { animation: "timing", config: { duration: 300, easing: Easing.out(Easing.cubic) } } as const;

// The four swipeable pages and More share this one footer. It lives inside this screen, so pushed
// detail pages slide over the footer along with everything else instead of fighting it.
export default function MainLayout() {
	const { colors } = useTheme();
	return (
		<View style={{ flex: 1, backgroundColor: colors.bg }}>
			<Stack screenOptions={{ headerShown: false, animation: "none", gestureEnabled: false, detachPreviousScreen: false, cardStyle: { backgroundColor: colors.bg } }}>
				<Stack.Screen name="(tabs)" />
				{/* More rises from the bottom over the pages, and slides back down to the bottom when it closes. */}
				<Stack.Screen
					name="more"
					options={{
						animation: "default",
						gestureDirection: "vertical",
						cardStyleInterpolator: CardStyleInterpolators.forVerticalIOS,
						transitionSpec: { open: SLIDE, close: SLIDE }
					}}
				/>
			</Stack>
			<TabBar />
		</View>
	);
}
