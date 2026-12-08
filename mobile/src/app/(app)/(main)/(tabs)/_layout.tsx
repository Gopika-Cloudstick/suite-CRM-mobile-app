import { useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import { TopTabs } from "expo-router/js-top-tabs";

import { PagerBridge } from "@/common/components/layout/TabBar";
import { useTheme } from "@/common/theme/ThemeProvider";
import { ackPagerAnimated, cancelPendingJumps, resyncPager, usePagerAnimated } from "@/common/utils/tabState";

// Swipeable pages: Home, Bookings, Delivery & Return and Customers (each switches its list inside the page). More lives outside the pager.
// A native pager follows the finger 1:1 and settles with a spring, so swiping is fully interactive.
export default function TabsLayout() {
	const { colors } = useTheme();
	const animated = usePagerAnimated();
	const { width } = useWindowDimensions();
	// Only the neighbouring pages are built at launch. Once the app is idle every page is built in the background, so a tap that goes
	// far (Bookings to Customers) lands on a page that is already there instead of building it, and waiting, at the moment of the tap.
	// Tells the jump logic that the pager now runs with this animation setting, so a far jump moves only once animation is really off.
	useEffect(() => { ackPagerAnimated(animated); }, [animated]);
	// Pages are built one at a time (not all four at once), so the background build never stalls a swipe or a scroll.
	const [preload, setPreload] = useState(1);
	useEffect(() => {
		const timers = [2, 3, 4].map((n, i) => setTimeout(() => setPreload(n), 1500 + i * 1500));
		return () => timers.forEach(clearTimeout);
	}, []);
	return (
		<TopTabs
			tabBarPosition="bottom"
			// Back is handled by PagerBridge, which keeps its own list of visited pages.
			backBehavior="none"
			// A finger on the pager cancels any delayed move from an earlier tap; when it lets go and the pager rests, header and footer re-sync.
			screenListeners={{ swipeStart: () => cancelPendingJumps(), swipeEnd: () => { setTimeout(resyncPager, 60); } }}
			tabBar={(props) => <PagerBridge {...props} />}
			screenOptions={{ swipeEnabled: true,animationEnabled: animated, // Pages mount on first visit (plus the neighbour, ready for a swipe): far less to build, hold and re-render on slower phones.
				lazy: true, lazyPreloadDistance: preload, sceneStyle: { backgroundColor: colors.bg, overflow: "hidden" } }}
			// The real screen width from the first frame: a zero width made every page lay out twice and sit offset (overlapping its neighbour) until the pager measured itself.
			initialLayout={{ width }}
		>
			<TopTabs.Screen name="index" />
			<TopTabs.Screen name="bookings" />
			<TopTabs.Screen name="rentals" />
			<TopTabs.Screen name="customers" />
		</TopTabs>
	);
}
