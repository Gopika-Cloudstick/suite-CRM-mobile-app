import { View } from "react-native";
import { Stack } from "expo-router/js-stack";

import { TabBar } from "@/common/components/layout/TabBar";
import { useTheme } from "@/common/theme/ThemeProvider";

// The four swipeable pages and More share this one footer. It lives inside this screen, so pushed
// detail pages slide over the footer along with everything else instead of fighting it.
export default function MainLayout() {
	const { colors } = useTheme();
	return (
		<View style={{ flex: 1, backgroundColor: colors.bg }}>
			<Stack screenOptions={{ headerShown: false, animation: "none", gestureEnabled: false, cardStyle: { backgroundColor: colors.bg } }} />
			<TabBar />
		</View>
	);
}
