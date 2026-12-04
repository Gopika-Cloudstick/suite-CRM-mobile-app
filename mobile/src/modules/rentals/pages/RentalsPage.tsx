import { useCallback, useDeferredValue, useMemo } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { Empty } from "@/common/components/ui/Empty";
import { Note } from "@/common/components/ui/Feedback";
import { GroupHead } from "@/common/components/ui/FindList";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { money, plural } from "@/common/utils/format";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { RentalCard, type RentalQueue } from "../components/RentalCard";
import { useRentalQueues } from "../hooks/useRentalQueues";
import { setRentalQueue, useRentalQueue, useRentalsQuery, useRentalsTopHeight } from "../utils/rentalsUi";

const HEADS: Record<RentalQueue, string> = { deliver: "Ready to hand over", return: "Out with customers", overdue: "Overdue returns", completed: "Returned" };
const EMPTIES: Record<RentalQueue, string> = { deliver: "No bookings are ready for pickup", return: "No garments are out for return", overdue: "Nothing is overdue", completed: "No returned bookings yet" };

// The Delivery & Return list for the chosen queue. The queue tabs and search are pinned above the pager (RentalsTop).
function RentalsQueuePage({ queue }: { queue: RentalQueue }) {
	const cfg = useCfg();
	const customers = useCustomers();
	const queues = useRentalQueues();
	const q = useRentalsQuery().toLowerCase();
	const topH = useRentalsTopHeight();

	// The Delivered page lists every delivered booking, so late ones show here as well as under Overdue.
	const rows = useMemo(() => {
		const source = queue === "return" ? queues.delivered : queues[queue];
		const byId = new Map(customers.map((c) => [c.id, c]));
		return source.filter((b) => {
			const c = byId.get(b.cust);
			return c ? (b.id + c.name + c.phone).toLowerCase().includes(q) : !q;
		});
	}, [queue, queues, customers, q]);
	const render = useCallback((b: Booking) => <RentalCard booking={b} queue={queue} />, [queue]);

	return (
		<Screen
			title="Delivery & Return"
			root
			refreshOffset={topH}
			// A virtualized list: only the cards on screen are built, so a long queue does not slow the swipe between queues.
			list={{ data: rows, keyOf: (b) => b.id, joined: true, render, empty: <Empty text={EMPTIES[queue]} /> }}
		>
			<View style={{ height: Math.max(0, topH - 16) }} />
			{queues.overdue.length && queue === "deliver" ? (
				<Note color="danger" icon="alert" chevron onPress={() => setRentalQueue("overdue")} title={`${plural(queues.overdue.length, "rental")} ${queues.overdue.length > 1 ? "are" : "is"} past the return date`} text={`Late fee ${money(cfg.lateFee)} a day. Call to arrange the return.`} />
			) : null}
			<GroupHead title={HEADS[queue]} count={rows.length} first />
		</Screen>
	);
}

// The one Delivery & Return page. The queue is state, so tapping Pending / Delivered / Overdue / Returned swaps the list in place.
// The tab highlight follows the tap at once (RentalsTop reads the queue directly); the list catches up in a low-priority render,
// so building a long list never holds up the tap, and the old list stays up until the new one is ready instead of blinking.
export default function RentalsPage() {
	const queue = useDeferredValue(useRentalQueue());
	return <RentalsQueuePage queue={queue} />;
}
