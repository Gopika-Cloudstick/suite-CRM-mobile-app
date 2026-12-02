import { Animated, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { openTab } from "@/common/utils/openTab";
import { useActiveTabBy } from "@/common/utils/tabState";
import { useSectionSwipe } from "@/common/hooks/useSectionSwipe";
import { useRentalQueues } from "../hooks/useRentalQueues";
import { setRentalsQuery, setRentalsTopHeight, useRentalsQuery } from "../utils/rentalsUi";
import type { RentalQueue } from "./RentalCard";

// The four Delivery & Return queues are four pages of the main pager, in this order.
const RENTAL_PAGES: { queue: RentalQueue; tab: "rentals" | "returns" | "overdue" | "returned" }[] = [
	{ queue: "deliver", tab: "rentals" },
	{ queue: "return", tab: "returns" },
	{ queue: "overdue", tab: "overdue" },
	{ queue: "completed", tab: "returned" }
];
const FIRST_RENTAL_PAGE = 2;

// Queue tabs and search, drawn once above the pager: they stay put while the queues slide underneath, and
// slide in and out with the pager when you come from Bookings or go on to Customers.
export function RentalsTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const index = useActiveTabBy((p) => Math.min(Math.max(p - FIRST_RENTAL_PAGE, 0), RENTAL_PAGES.length - 1));
	const queues = useRentalQueues();
	const q = useRentalsQuery();
	const first = FIRST_RENTAL_PAGE;
	const last = first + RENTAL_PAGES.length - 1;
	const translateX = position.interpolate({ inputRange: [first - 1, first, last, last + 1], outputRange: [width, 0, 0, -width], extrapolate: "clamp" });
	const queue = RENTAL_PAGES[index].queue;
	// Swiping left on this strip goes straight to Customers, whichever queue is open.
	const toCustomers = useSectionSwipe(() => openTab("customers"));

	return (
		<GestureDetector gesture={toCustomers}>
		<Animated.View
			onLayout={(e) => setRentalsTopHeight(e.nativeEvent.layout.height)}
			style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: 12, transform: [{ translateX }] }}
		>
			<View>
				<Segmented
					boxy
					solid
					value={queue}
					onChange={(k) => openTab(RENTAL_PAGES.find((p) => p.queue === k)!.tab)}
					options={[["deliver", "Pending", queues.deliver.length], ["return", "Delivered", queues.delivered.length], ["overdue", "Overdue", queues.overdue.length, "danger"], ["completed", "Returned", queues.completed.length]]}
				/>
				<SearchBox value={q} onChangeText={setRentalsQuery} placeholder="Name, phone or booking" />
			</View>
		</Animated.View>
		</GestureDetector>
	);
}
