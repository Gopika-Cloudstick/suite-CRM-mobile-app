import { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Empty } from "@/common/components/ui/Empty";
import { Note } from "@/common/components/ui/Feedback";
import { Segmented } from "@/common/components/ui/Chips";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Section } from "@/common/components/ui/Section";
import { useBookings, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { money, plural } from "@/common/utils/format";
import { RentalCard, type RentalQueue } from "../components/RentalCard";
import { isOverdue } from "@/modules/bookings/utils/bookingMath";

const HEADS: Record<RentalQueue, string> = { deliver: "Ready to hand over", return: "Out with customers", overdue: "Overdue returns", completed: "Returned" };
const EMPTIES: Record<RentalQueue, string> = { deliver: "No bookings are ready for pickup", return: "No garments are out for return", overdue: "Nothing is overdue", completed: "No returned bookings yet" };

export default function RentalsPage() {
	const params = useLocalSearchParams<{ f?: string }>();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const [tab, setTab] = useState<RentalQueue>((params.f as RentalQueue) || "deliver");
	const [q, setQ] = useState("");
	const [seen, setSeen] = useState(params.f);
	if (params.f !== seen) {
		setSeen(params.f);
		if (params.f) setTab(params.f as RentalQueue);
	}

	const queues = useMemo(() => ({
		deliver: bookings.filter((b) => b.status === "ready_to_deliver"),
		return: bookings.filter((b) => b.status === "delivered" && !isOverdue(b, cfg)),
		overdue: bookings.filter((b) => isOverdue(b, cfg)),
		completed: bookings.filter((b) => b.status === "returned")
	}), [bookings, cfg]);

	const rows = queues[tab].filter((b) => {
		const c = customers.find((x) => x.id === b.cust)!;
		return (b.id + c.name + c.phone).toLowerCase().includes(q.toLowerCase());
	});

	const pinned = (
		<View>
			<Segmented boxy value={tab} onChange={(k) => setTab(k as RentalQueue)} options={[["deliver", "Pending", queues.deliver.length], ["return", "Delivered", queues.return.length], ["overdue", "Overdue", queues.overdue.length, "danger"], ["completed", "Returned", queues.completed.length]]} />
			<SearchBox value={q} onChangeText={setQ} placeholder="Name, phone or booking no." />
		</View>
	);

	return (
		<Screen
			title="Delivery & Return"
			root
			pinned={pinned}
			list={{
				data: rows,
				keyOf: (b) => b.id,
				render: (b) => <RentalCard booking={b} queue={tab} />,
				empty: <Empty text={EMPTIES[tab]} />
			}}
		>
			{queues.overdue.length && tab !== "overdue" ? (
				<Note color="danger" icon="alert" chevron onPress={() => setTab("overdue")} title={`${plural(queues.overdue.length, "rental")} ${queues.overdue.length > 1 ? "are" : "is"} past the return date`} text={`Late fee ${money(cfg.lateFee)} a day. Call to arrange the return.`} />
			) : null}
			<Section title={HEADS[tab]} first />
		</Screen>
	);
}

