import { memo } from "react";
import { Animated, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { openTab } from "@/common/utils/openTab";
import { useLanded } from "@/common/utils/tabState";
import { useSectionSwipe } from "@/common/hooks/useSectionSwipe";
import { useRentalQueues } from "../hooks/useRentalQueues";
import { setRentalQueue, setRentalsQuery, setRentalsTopHeight, useRentalQueue, useRentalsQuery, type RentalQueueKey } from "../utils/rentalsUi";

const ORDER: RentalQueueKey[] = ["deliver", "return", "overdue", "completed"];
const PAGE = 2; // Delivery & Return is page 2 of the pager

// Queue tabs and search, drawn once above the pager: they stay put while the queues slide underneath, and
// slide in and out with the pager when you come from Bookings or go on to Customers.
export const RentalsTop = memo(function RentalsTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const queue = useRentalQueue();
	// Once the pager has settled here the strip is drawn with no transform at all: on Android a view moved by an animated transform keeps
	// its old touch area until it is laid out again, which made the first tap after arriving on this page miss the cards.
	const here = useLanded() === PAGE;
	const queues = useRentalQueues();
	const q = useRentalsQuery();
	const translateX = position.interpolate({ inputRange: [PAGE - 1, PAGE, PAGE + 1], outputRange: [width, 0, -width], extrapolate: "clamp" });
	// A swipe on this strip steps through the queues, and past either end goes on to Customers or back to Bookings.
	const step = useSectionSwipe(
		() => { const i = ORDER.indexOf(queue); if (i < ORDER.length - 1) setRentalQueue(ORDER[i + 1]); else openTab("customers"); },
		() => { const i = ORDER.indexOf(queue); if (i > 0) setRentalQueue(ORDER[i - 1]); else openTab("bookings"); }
	);

	return (
		<GestureDetector gesture={step}>
		<Animated.View
			onLayout={(e) => setRentalsTopHeight(e.nativeEvent.layout.height)}
			style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: 12, ...(here ? {} : { transform: [{ translateX }] }) }}
		>
			<View>
				<Segmented
					boxy
					solid
					value={queue}
					onChange={(k) => setRentalQueue(k as RentalQueueKey)}
					options={[["deliver", "Pending", queues.deliver.length], ["return", "Delivered", queues.delivered.length], ["overdue", "Overdue", queues.overdue.length, "danger"], ["completed", "Returned", queues.completed.length]]}
				/>
				<SearchBox value={q} onChangeText={setRentalsQuery} placeholder="Name, phone or booking" />
			</View>
		</Animated.View>
		</GestureDetector>
	);
});
