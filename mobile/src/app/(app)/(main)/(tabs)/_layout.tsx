import { TopTabs } from "expo-router/js-top-tabs";

import { PagerBridge } from "@/common/components/layout/TabBar";
import { HomeTop } from "@/modules/dashboard/components/HomeTop";
import { CustomersTop } from "@/modules/customers/components/CustomersTop";
import { RentalsTop } from "@/modules/rentals/components/RentalsTop";
import { useTheme } from "@/common/theme/ThemeProvider";

// Swipeable pages: Home (Overview, Your work), Bookings, Delivery & Return (Pending, Delivered, Overdue, Returned), Customers (Rental, Sale). More lives outside the pager.
// A native pager follows the finger 1:1 and settles with a spring, so swiping is fully interactive.
export default function TabsLayout() {
	const { colors } = useTheme();
	return (
		<TopTabs
			tabBarPosition="bottom"
			tabBar={(props) => (
				<>
					<PagerBridge {...props} />
					<HomeTop position={props.position} />
					<RentalsTop position={props.position} />
					<CustomersTop position={props.position} />
				</>
			)}
			screenOptions={{ swipeEnabled: true, animationEnabled: true, lazy: true, lazyPreloadDistance: 1, sceneStyle: { backgroundColor: colors.bg } }}
			initialLayout={{ width: 0 }}
		>
			<TopTabs.Screen name="index" />
			<TopTabs.Screen name="work" />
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
