import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { ChipRow } from "@/common/components/ui/Chips";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { PickRow, Kpi, ListItem } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBookings, useScope, useScopedCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { spacing } from "@/common/theme/tokens";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { CustomersFilterSheet } from "../components/CustomersFilterSheet";
import { removeCustomer } from "../store/customerSlice";
import type { Customer } from "../types/customer.types";
import { custStats, registeredThisMonth, saleStats } from "../utils/customerStats";
import { customerFilterCount, useCustomerFilters, useCustomersQuery, useCustomersTopHeight } from "../utils/customersUi";

// One of the two Customers pages. The Rental / Sale switch and search are pinned above the pager (CustomersTop),
// so each page is only its own stats and list, and swiping between them is the pager's own swipe.
export function CustomersKindPage({ kind }: { kind: "rental" | "sale" }) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const customers = useScopedCustomers();
	const bookings = useBookings();
	const sales = useAppSelector((s) => s.sales.sales);
	const branches = useAppSelector((s) => s.branches.branches);
	const scope = useScope();
	const q = useCustomersQuery().toLowerCase();
	const topH = useCustomersTopHeight();
	const filters = useCustomerFilters();
	const [form, setForm] = useState<"" | "add" | "edit">("");
	const [filterSheet, setFilterSheet] = useState(false);
	const [picked, setPicked] = useState<Customer | null>(null);
	const [confirm, setConfirm] = useState(false);
	const sale = kind === "sale";
	const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "-";
	// "14 Mar 2026" -> "14 Mar 26": a list line has to fit beside the amount owed.
	const short = (d: string) => dfmt(d).replace(/ 20(dd)$/, " $1");

	const ofKind = useMemo(() => customers.filter((c) => c.type === kind), [customers, kind]);
	const rental = useMemo(() => customers.filter((c) => c.type === "rental"), [customers]);
	const rows = useMemo(() => {
		let r = ofKind.filter((c) => (c.name + c.phone + c.code + c.email).toLowerCase().includes(q));
		if (filters.branch) r = r.filter((c) => c.branch === filters.branch);
		if (filters.from) r = r.filter((c) => c.since >= filters.from);
		if (filters.to) r = r.filter((c) => c.since <= filters.to);
		if (!sale && filters.pending) r = r.filter((c) => custStats(c, bookings).pending > 0);
		return r;
	}, [ofKind, bookings, q, filters, sale]);

	const withPend = rental.filter((c) => custStats(c, bookings).pending > 0);
	const stats = rental.map((c) => custStats(c, bookings));
	const saleTotal = ofKind.reduce((t, c) => t + saleStats(c, sales).amount, 0);

	const kpis = sale
		? [
			<Kpi key="a" fixedWidth label="Sale customers" value={ofKind.length} />,
			<Kpi key="b" fixedWidth label="New this month" value={ofKind.filter(registeredThisMonth).length} color="success" />,
			<Kpi key="c" fixedWidth label="Total sales amount" value={money(saleTotal)} />
		]
		: [
			<Kpi key="a" fixedWidth label="Total customers" value={rental.length} />,
			<Kpi key="b" fixedWidth label="New this month" value={rental.filter(registeredThisMonth).length} color="success" />,
			<Kpi key="c" fixedWidth label="Active rentals" value={stats.filter((s) => s.active).length} hint="Booked, ready or out" />,
			<Kpi key="d" fixedWidth label="Repeat customers" value={stats.filter((s) => s.live > 1).length} hint="More than one booking" />,
			<Kpi key="e" fixedWidth label="Pending payments" value={withPend.length} hint={money(withPend.reduce((s, c) => s + custStats(c, bookings).pending, 0)) + " to collect"} color={withPend.length ? "warning" : undefined} />
		];

	const nFilters = customerFilterCount(filters) - (sale && filters.pending ? 1 : 0);
	const del = () => {
		if (!picked) return;
		const used = bookings.some((b) => b.cust === picked.id) || sales.some((s) => s.cust === picked.name);
		setConfirm(false);
		if (used) return toast("This customer has bookings or sales and cannot be deleted");
		dispatch(removeCustomer(picked.id));
		setPicked(null);
		toast("Customer deleted");
	};

	return (
		<>
			<Screen
				title="Customers"
				root
				refreshOffset={topH}
				fab={{ label: sale ? "Add sale customer" : "Add customer", onPress: () => { setPicked(null); setForm("add"); } }}
				list={{
					data: rows,
					keyOf: (c) => c.id,
					render: (c) => {
						const place = [c.email, c.city].filter(Boolean).join(" · ");
						const where = scope.isBound ? "" : branchName(c.branch) + " · ";
						if (sale) {
							const s = saleStats(c, sales);
							return (
								<ListItem
									avatar={c.name}
									title={c.name}
									subtitle={`${c.code} · ${c.phone}`}
									lines={[`${where}Reg ${short(c.since)}`, `Last sale ${s.last ? short(s.last) : "-"}`]}
									right={<><AppText weight="bold" size="md">{money(s.amount)}</AppText><AppText size="sm" color="muted">{s.n} {s.n === 1 ? "sale" : "sales"}</AppText></>}
									onPress={() => setPicked(c)}
								/>
							);
						}
						const s = custStats(c, bookings);
						return (
							<ListItem
								avatar={c.name}
								title={c.name}
								subtitle={`${c.code} · ${c.phone}`}
								lines={[
									...(place ? [place] : []),
									`${where}Reg ${short(c.since)}`,
									`${s.live} ${s.live === 1 ? "booking" : "bookings"} · ${money(s.total)}`,
									`Last booking ${s.last ? short(s.last) : "-"}`
								]}
								right={s.pending ? <Pill label={"Due " + money(s.pending)} color="danger" /> : undefined}
								onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })}
							/>
						);
					},
					empty: <Empty text={sale ? "No sale customers yet" : "No customers found"} />
				}}
			>
				<View style={{ height: Math.max(0, topH - 16) }} />
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.screenX, marginBottom: spacing.s3 }} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: spacing.screenX }}>{kpis}</ScrollView>
				<View style={{ marginBottom: spacing.s3, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
					<ChipRow options={[["f", nFilters ? `Filters (${nFilters})` : "Filters"]]} value={nFilters ? "f" : ""} onChange={() => setFilterSheet(true)} bleed={false} />
					<AppText size="sm" color="muted">{rows.length} {rows.length === 1 ? "customer" : "customers"}</AppText>
				</View>
			</Screen>

			<CustomerFormSheet visible={form !== ""} sale={sale} customer={form === "edit" ? picked ?? undefined : undefined} onClose={() => { setForm(""); setPicked(null); }} />
			<CustomersFilterSheet visible={filterSheet} rental={!sale} onClose={() => setFilterSheet(false)} />

			<Sheet visible={!!picked && form === "" && !confirm} title={picked?.name ?? ""} onClose={() => setPicked(null)}>
				<PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => setForm("edit")} />
				<PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => setConfirm(true)} />
			</Sheet>
			<ConfirmSheet visible={confirm} title="Delete customer" text={`Delete ${picked?.name ?? "this customer"}? A customer with bookings, invoices or sales cannot be deleted. This cannot be undone.`} label="Delete" onClose={() => setConfirm(false)} onConfirm={del} />
		</>
	);
}

export default function CustomersPage() {
	return <CustomersKindPage kind="rental" />;
}
