import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { ToggleChip } from "@/common/components/ui/Chips";
import { Kpi, ListItem } from "@/common/components/ui/Rows";
import { useBookings, useScopedCustomers } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { spacing } from "@/common/theme/tokens";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { custStats } from "../utils/customerStats";
import { useCustomersQuery, useCustomersTopHeight } from "../utils/customersUi";

// One of the two Customers pages. The Rental / Sale switch and search are pinned above the pager (CustomersTop),
// so each page is only its own stats and list, and swiping between them is the pager's own swipe.
export function CustomersKindPage({ kind }: { kind: "rental" | "sale" }) {
	const customers = useScopedCustomers();
	const bookings = useBookings();
	const q = useCustomersQuery().toLowerCase();
	const topH = useCustomersTopHeight();
	const [pendOnly, setPendOnly] = useState(false);
	const [form, setForm] = useState(false);
	const sale = kind === "sale";

	const rental = customers.filter((c) => c.type === "rental");
	const withPend = rental.filter((c) => custStats(c, bookings).pending > 0);
	const rows = useMemo(() => {
		let r = customers.filter((c) => c.type === kind && (c.name + c.phone + c.code).toLowerCase().includes(q));
		if (kind === "rental" && pendOnly) r = r.filter((c) => custStats(c, bookings).pending > 0);
		return r;
	}, [customers, bookings, kind, q, pendOnly]);

	const kpis = sale
		? [<Kpi key="a" fixedWidth label="Sale customers" value={1} />, <Kpi key="b" fixedWidth label="New this month" value={1} color="success" />, <Kpi key="c" fixedWidth label="Total sales amount" value={money(1200)} />]
		: [
			<Kpi key="a" fixedWidth label="Total customers" value={rental.length} />,
			<Kpi key="b" fixedWidth label="New this month" value={1} color="success" />,
			<Kpi key="c" fixedWidth label="Active rentals" value={bookings.filter((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status)).length} />,
			<Kpi key="d" fixedWidth label="Repeat customers" value={1} />,
			<Kpi key="e" fixedWidth label="Pending payments" value={withPend.length} hint={money(withPend.reduce((s, c) => s + custStats(c, bookings).pending, 0)) + " to collect"} color={withPend.length ? "warning" : undefined} />
		];

	return (
		<>
			<Screen
				title="Customers"
				root
				refreshOffset={topH}
				fab={{ label: sale ? "Add sale customer" : "Add customer", onPress: () => setForm(true) }}
				list={{
					data: rows,
					keyOf: (c) => c.id,
					render: (c) => {
						const s = custStats(c, bookings);
						return sale ? (
							<ListItem avatar={c.name} title={c.name} subtitle={`${c.code} · ${c.phone}`} right={<><AppText weight="bold" size="md">{money(1200)}</AppText><AppText size="sm" color="muted">1 sale</AppText></>} />
						) : (
							<ListItem avatar={c.name} title={c.name} subtitle={`${c.code} · ${c.phone}`} lines={[`${s.n} ${s.n === 1 ? "booking" : "bookings"} · ${money(s.total)} · Last ${s.last ? dfmt(s.last) : "-"}`]} right={s.pending ? <Pill label={"Due " + money(s.pending)} color="danger" /> : undefined} onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })} />
						);
					},
					empty: <Empty text={sale ? "No sale customers yet" : "No customers found"} />
				}}
			>
				<View style={{ height: Math.max(0, topH - 16) }} />
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.screenX, marginBottom: spacing.s3 }} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: spacing.screenX }}>{kpis}</ScrollView>
				{kind === "rental" ? <View style={{ marginBottom: spacing.s3 }}><ToggleChip label="Pending payments only" on={pendOnly} onPress={() => setPendOnly((v) => !v)} /></View> : null}
			</Screen>
			<CustomerFormSheet visible={form} sale={sale} onClose={() => setForm(false)} />
		</>
	);
}

export default function CustomersPage() {
	return <CustomersKindPage kind="rental" />;
}
