import { useRef } from "react";
import { View } from "react-native";
import { Tabs, router, usePathname } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { TabBar } from "@/common/components/layout/TabBar";
import { showTabBar } from "@/common/hooks/useTabBarScroll";

// Swipe order: Home, Bookings, Rentals (delivery & return), Customers.
const SWIPE_ROUTES = ["/", "/bookings", "/rentals", "/customers"] as const;

export default function TabsLayout() {
	const pathname = usePathname();
	const current = useRef(pathname);
	current.current = pathname;

	const swipe = Gesture.Pan()
		.runOnJS(true)
		.activeOffsetX([-28, 28])
		.failOffsetY([-18, 18])
		.onEnd((e) => {
			const i = SWIPE_ROUTES.findIndex((r) => r === (current.current === "" ? "/" : current.current));
			if (i < 0) return;
			const far = Math.abs(e.translationX) > 60 || Math.abs(e.velocityX) > 600;
			if (!far) return;
			const next = e.translationX < 0 ? i + 1 : i - 1;
			if (next < 0 || next >= SWIPE_ROUTES.length) return;
			showTabBar();
			router.navigate(SWIPE_ROUTES[next]);
		});

	return (
		<GestureDetector gesture={swipe}>
			<View style={{ flex: 1 }}>
				<Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
					<Tabs.Screen name="index" />
					<Tabs.Screen name="bookings" />
					<Tabs.Screen name="rentals" />
					<Tabs.Screen name="customers" />
					<Tabs.Screen name="more" />
				</Tabs>
			</View>
		</GestureDetector>
	);
}
