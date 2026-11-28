import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, Row, Stack, Swatch } from "@/common/components/ui/Rows";
import { Section } from "@/common/components/ui/Section";
import { useBookings, useGarment } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { setGarmentStatus } from "../store/inventorySlice";
import type { ColorName } from "@/common/theme/tokens";

export default function GarmentDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const g = useGarment(id);
	const bookings = useBookings();
	const branches = useAppSelector((s) => s.branches.branches);
	const [retire, setRetire] = useState(false);
	if (!g) return <Screen title="Garment"><Empty text="Garment not found" /></Screen>;

	const bs = bookings.filter((b) => b.items.some((i) => i.gid === g.id));
	const cur = bs.find((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status));
	const statusColor: ColorName = g.status === "damaged" ? "danger" : g.status === "available" ? "success" : "warning";

	return (
		<>
			<Screen title={g.name}>
				<Card>
					<Row>
						<Swatch hex={g.hex} size={72} />
						<View style={{ flex: 1, gap: 6 }}>
							<AppText size="lg" weight="bold">{g.name}</AppText>
							<AppText size="sm" color="muted" mono>{g.bc}</AppText>
							<Badge status={g.status} />
						</View>
					</Row>
				</Card>
				<View style={{ marginTop: 12 }}>
					<KpiGrid>
						<Half><Kpi label="Times rented" value={g.rents} hint={g.rents ? "Completed rentals" : "Never rented"} /></Half>
						<Half><Kpi label="Out now" value={cur ? 1 : 0} color={cur ? "warning" : undefined} hint={cur ? "On booking " + cur.id : "Not on a booking"} /></Half>
						<Half><Kpi label="Last rented" value={bs.length ? dfmt(bs[0].pickup) : "-"} /></Half>
						<Half><Kpi label="Status" value={STATUS[g.status][0]} color={statusColor} hint={g.status === "retired" ? "Removed from stock" : "In stock"} /></Half>
					</KpiGrid>
				</View>
				<Section title="Details" />
				<Card style={{ marginTop: 0 }}>
					<KvList rows={[["Category", g.cat], ["Brand", g.brand], ["Size", g.size], ["Colour", g.color], ["Branch", branches.find((b) => b.id === g.branch)?.name ?? "-"], ["Rental price", money(g.rent)], ["Purchase cost", money(g.cost)], ["Condition", { A: "Excellent", B: "Good", C: "Worn" }[g.grade]], ["Purchased", dfmt(g.bought)], ["Accessories", g.acc.map((a) => a.name).join(", ") || "-"]]} />
				</Card>
				{cur ? <><Section title="Current booking" /><Stack><BookingCard booking={cur} /></Stack></> : null}
				<Section title="Rental history" />
				<Stack>{bs.length ? bs.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="Never rented" />}</Stack>
				<View style={{ marginTop: 16, gap: 12 }}>
					<Row>
						{g.status === "inspection" || g.status === "damaged"
							? <Button label="Return to stock" variant="ghost" flex={1} onPress={() => { dispatch(setGarmentStatus({ id: g.id, status: "available" })); toast("Back in stock"); }} />
							: <Button label="Send to inspection" variant="ghost" flex={1} disabled={g.status !== "available"} onPress={() => { dispatch(setGarmentStatus({ id: g.id, status: "inspection" })); toast("Sent to inspection"); }} />}
						<Button label="Book this" flex={1} disabled={g.status !== "available"} onPress={() => router.push({ pathname: "/booking/new", params: { garment: g.id } })} />
					</Row>
					<Button label="Retire garment" variant="danger" block disabled={!["available", "inspection", "damaged"].includes(g.status)} onPress={() => setRetire(true)} />
				</View>
			</Screen>
			<ReasonSheet visible={retire} title="Retire garment" text="Retired garments cannot be booked." label="Retire" onClose={() => setRetire(false)} onConfirm={(reason) => { dispatch(setGarmentStatus({ id: g.id, status: "retired", reason })); setRetire(false); toast("Garment retired"); }} />
		</>
	);
}
