import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { Segmented, ToggleChip } from "@/common/components/ui/Chips";
import { Kpi, ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useBookings, useCustomers } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { spacing } from "@/common/theme/tokens";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { custStats } from "../utils/customerStats";

export default function CustomersPage() {
	const customers = useCustomers();
	const bookings = useBookings();
	const [tab, setTab] = useState("rental");
	const [q, setQ] = useState("");
	const [pendOnly, setPendOnly] = useState(false);
	const [form, setForm] = useState(false);

	const rental = customers.filter((c) => c.type === "rental");
	const withPend = rental.filter((c) => custStats(c, bookings).pending > 0);
	const rows = useMemo(() => {
		let r = customers.filter((c) => c.type === tab && (c.name + c.phone + c.code).toLowerCase().includes(q.toLowerCase()));
		if (tab === "rental" && pendOnly) r = r.filter((c) => custStats(c, bookings).pending > 0);
		return r;
	}, [customers, bookings, tab, q, pendOnly]);

	const kpis = tab === "sale"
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
				fab={{ label: tab === "sale" ? "Add sale customer" : "Add customer", onPress: () => setForm(true) }}
				list={{
					data: rows,
					keyOf: (c) => c.id,
					render: (c) => {
						const s = custStats(c, bookings);
						return tab === "sale" ? (
							<ListItem avatar={c.name} title={c.name} subtitle={`${c.code} · ${c.phone}`} right={<><AppText weight="bold" size="md">{money(1200)}</AppText><AppText size="sm" color="muted">1 sale</AppText></>} />
						) : (
							<ListItem avatar={c.name} title={c.name} subtitle={`${c.code} · ${c.phone}`} lines={[`${s.n} bookings · ${money(s.total)} · Last ${s.last ? dfmt(s.last) : "-"}`]} right={s.pending ? <Pill label={"Due " + money(s.pending)} color="danger" /> : undefined} onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })} />
						);
					},
					empty: <Empty text={tab === "sale" ? "No sale customers yet" : "No customers found"} />
				}}
			>
				<Segmented value={tab} onChange={setTab} options={[["rental", "Rental customers"], ["sale", "Sale customers"]]} />
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.screenX, marginBottom: spacing.s3 }} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: spacing.screenX }}>{kpis}</ScrollView>
				<SearchBox value={q} onChangeText={setQ} placeholder="Name, phone or customer ID" />
				{tab === "rental" ? <View style={{ marginBottom: spacing.s3 }}><ToggleChip label="Pending payments only" on={pendOnly} onPress={() => setPendOnly((v) => !v)} /></View> : null}
			</Screen>
			<CustomerFormSheet visible={form} sale={tab === "sale"} onClose={() => setForm(false)} />
		</>
	);
}
