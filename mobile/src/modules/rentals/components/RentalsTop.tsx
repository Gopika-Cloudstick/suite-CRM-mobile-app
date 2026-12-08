import { memo, useCallback, useEffect, useRef } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { openTab } from "@/common/utils/openTab";
import { useRentalQueues } from "../hooks/useRentalQueues";
import { setRentalQueue, setRentalsQuery, useRentalQueue, useRentalsQuery, type RentalQueueKey } from "../utils/rentalsUi";

const ORDER: RentalQueueKey[] = ["deliver", "return", "overdue", "completed"];
const COMMIT_DISTANCE = 48;
const COMMIT_VELOCITY = 600;

// Queue tabs and search. They are drawn inside the Delivery & Return page itself (the Screen's fixed `top` block), so they move with
// the page natively while swiping. A separate strip drawn over the pager had to be moved by JavaScript, which flickered and
// overlapped the neighbouring page whenever the JS thread was busy.
export const RentalsTop = memo(function RentalsTop() {
	const queue = useRentalQueue();
	const queues = useRentalQueues();
	const q = useRentalsQuery();

	// A sideways swipe on this strip steps through the queues (Pending, Delivered, Overdue, Returned); past either end it goes on to
	// Customers or back to Bookings. Swiping the records below it is left to the page pager, as on Customers and Bookings.
	// Built once and reading the newest queue through a ref: a gesture rebuilt on every queue change cancelled taps on the tabs.
	const now = useRef(queue);
	useEffect(() => { now.current = queue; });
	const step = useCallback((dir: -1 | 1) => {
		const i = ORDER.indexOf(now.current);
		const to = i + dir;
		if (to >= 0 && to < ORDER.length) setRentalQueue(ORDER[to]);
		else openTab(dir > 0 ? "customers" : "bookings");
	}, []);
	const swipe = usePanGesture({
		activeOffsetX: [-10, 10],
		failOffsetY: [-12, 12],
		onDeactivate: (e) => {
			"worklet";
			if (e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY) scheduleOnRN(step, 1);
			else if (e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY) scheduleOnRN(step, -1);
		}
	});

	return (
		<GestureDetector gesture={swipe}>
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
		</GestureDetector>
	);
});
