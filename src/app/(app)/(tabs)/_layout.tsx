import { Tabs } from "expo-router";

import { TabBar } from "@/common/components/layout/TabBar";

export default function TabsLayout() {
	return (
		<Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
			<Tabs.Screen name="index" />
			<Tabs.Screen name="bookings" />
			<Tabs.Screen name="rentals" />
			<Tabs.Screen name="customers" />
			<Tabs.Screen name="more" />
		</Tabs>
	);
}
