import { TopTabs } from "expo-router/js-top-tabs";

import { PagerBridge } from "@/common/components/layout/TabBar";
import { CustomersTop } from "@/modules/customers/components/CustomersTop";
import { RentalsTop } from "@/modules/rentals/components/RentalsTop";
import { useTheme } from "@/common/theme/ThemeProvider";
import { usePagerAnimated } from "@/common/utils/tabState";

// Swipeable pages: Home, Bookings, Delivery & Return (Pending, Delivered, Overdue, Returned), Customers (Rental, Sale). More lives outside the pager.
// A native pager follows the finger 1:1 and settles with a spring, so swiping is fully interactive.
export default function TabsLayout() {
	const { colors } = useTheme();
	const animated = usePagerAnimated();
	return (
		<TopTabs
			tabBarPosition="bottom"
			// Back is handled by PagerBridge, which keeps its own list of visited pages.
			backBehavior="none"
			tabBar={(props) => (
				<>
					<PagerBridge {...props} />
					<RentalsTop position={props.position} />
					<CustomersTop position={props.position} />
				</>
			)}
			screenOptions={{ swipeEnabled: true, animationEnabled: animated, // Pages mount on first visit (plus the neighbour, ready for a swipe) instead of all eight at launch: far less to build, hold and re-render on slower phones.
				lazy: true, lazyPreloadDistance: 1, sceneStyle: { backgroundColor: colors.bg } }}
			initialLayout={{ width: 0 }}
		>
			<TopTabs.Screen name="index" />
			<TopTabs.Screen name="bookings" />
			<TopTabs.Screen name="rentals" />
			<TopTabs.Screen name="returns" />
			<TopTabs.Screen name="overdue" />
			<TopTabs.Screen name="returned" />
			<TopTabs.Screen name="customers" />
			<TopTabs.Screen name="salecustomers" />
		</TopTabs>
	);
}
