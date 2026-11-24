import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Screen } from "@/common/components/layout/Screen";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { ListItem, Stack } from "@/common/components/ui/Rows";
import { useBookings } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { invTotal } from "@/modules/bookings/utils/bookingMath";

export default function StaffDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const s = useAppSelector((st) => st.staff.staff.find((x) => x.id === id));
	const branches = useAppSelector((st) => st.branches.branches);
	const bookings = useBookings();
	const [tab, setTab] = useState("bookings");
	if (!s) return <Screen title="Staff"><Empty text="Staff member not found" /></Screen>;
	const bs = bookings.filter((b) => b.staff === s.name);

	return (
		<Screen title={s.name}>
			<Card><KvList rows={[["Role", s.role], ["Branch", branches.find((b) => b.id === s.branch)?.name ?? "-"], ["Phone", s.phone], ["Status", s.active ? "Active" : "Inactive"]]} /></Card>
			<View style={{ height: 12 }} />
			<Segmented value={tab} onChange={setTab} options={[["bookings", "Bookings"], ["invoices", "Invoices"], ["discounts", "Discounts"]]} />
			{tab === "bookings" ? <Stack>{bs.length ? bs.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="No bookings" />}</Stack> : null}
			{tab === "invoices" ? <Stack>{bs.filter((b) => b.invoice).map((b) => <ListItem key={b.id} title={b.invoice!.no} subtitle={dfmt(b.invoice!.date)} right={<AppText weight="bold">{money(invTotal(b))}</AppText>} onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })} />)}{bs.length ? null : <Empty text="No invoices" />}</Stack> : null}
			{tab === "discounts" ? <Card><KvList rows={[["Discount requests", "3"], ["Approved", "2"], ["Highest percent", "15%"]]} /></Card> : null}
		</Screen>
	);
}

