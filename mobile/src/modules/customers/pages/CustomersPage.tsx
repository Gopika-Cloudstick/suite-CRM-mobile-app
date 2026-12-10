import { useCallback, useEffect, useMemo, useState } from "react";
import { customerRemoveOnServer } from "@/common/api/writes";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Empty } from "@/common/components/ui/Empty";
import { api } from "@/common/api/client";
import { refreshLists } from "@/common/api/sync";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { customerFilters } from "@/common/utils/exportFilters";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, PickRow, ListItem } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBookings, useScope, useScopedCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { removeCustomer } from "../store/customerSlice";
import type { Customer } from "../types/customer.types";
import { custStats, registeredThisMonth, saleStats } from "../utils/customerStats";
import { useCustomerFilters, useCustomerKind, useCustomersQuery } from "../utils/customersUi";
import { useKindSwipe } from "../utils/useKindSwipe";
import { CustomersTop } from "../components/CustomersTop";

// One of the two Customers pages. The Rental / Sale switch and search are pinned above the pager (CustomersTop),
// so each page is only its own stats and list, and swiping between them is the pager's own swipe.
/** What the server reports for one Customers tab (the website's "Customer status" figures). */
interface CustomerStats { total: number; new_this_month: number; sales_amount?: number; active_rentals?: number; repeat_customers?: number; with_pending: number; pending_amount?: number }

function CustomersKindPage({ kind }: { kind: "rental" | "sale" }) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const customers = useScopedCustomers();
	const bookings = useBookings();
	const sales = useAppSelector((s) => s.sales.sales);
	const branches = useAppSelector((s) => s.branches.branches);
	const q = useCustomersQuery().toLowerCase();
	const filters = useCustomerFilters();
	const [form, setForm] = useState<"" | "add" | "edit">("");
	const [picked, setPicked] = useState<Customer | null>(null);
	const [confirm, setConfirm] = useState(false);
	const sale = kind === "sale";
	const swipe = useKindSwipe(kind);
	const scope = useScope();
	// The list is the server's current list each time this screen opens, not whatever was cached at sign-in.
	useFocusEffect(useCallback(() => { void refreshLists(["customers"]); }, []));

	// The figures above the list are the server's own (the same call the website makes), never counted from the phone's copy of the list,
	// so "Total customers" is the same number on both. The branch and dates are the filters in force; it is read again when the list changes.
	const branchSel = scope.all ? filters.branch : scope.branchId;
	const statsKey = JSON.stringify([kind, branchSel, filters.from, filters.to, customers.length]);
	const scopeKey = JSON.stringify([kind, branchSel, filters.from, filters.to]);
	const [stats, setStats] = useState<{ scope: string; v: CustomerStats } | null>(null);
	useEffect(() => {
		let alive = true;
		api.get("/customer/stats", { type: kind, branch_id: branchSel, from_date: filters.from, to_date: filters.to }).then((r) => {
			const d = r?.message ?? r?.data ?? r;
			if (alive && d && typeof d === "object") setStats({ scope: scopeKey, v: d });
		}).catch(() => undefined);
		return () => { alive = false; };
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [statsKey]);
	// Another tab or filter never shows the previous one's figures; a refresh after an add or delete keeps the last ones until the new arrive.
	const st = stats?.scope === scopeKey ? stats.v : undefined;
	const num = (n: number | undefined) => (n === undefined || n === null ? "-" : Number(n).toLocaleString("en-IN"));

	const ofKind = useMemo(() => customers.filter((c) => c.type === kind || (kind === "sale" && !!c.alsoSale)), [customers, kind]);
	const rows = useMemo(() => {
		let r = ofKind.filter((c) => (c.name + c.phone + c.code + c.email).toLowerCase().includes(q));
		if (filters.branch) r = r.filter((c) => c.branch === filters.branch);
		if (filters.from) r = r.filter((c) => c.since >= filters.from);
		if (filters.to) r = r.filter((c) => c.since <= filters.to);
		if (!sale && filters.pending) r = r.filter((c) => custStats(c, bookings).pending > 0);
		return r;
	}, [ofKind, bookings, q, filters, sale]);

	// The server's figures know the branch and dates only. A search or the pending-only filter narrows the list further, so then the
	// cards are worked out from exactly the rows the list shows, and never claim more customers than the list has.
	const narrowed = !!q || (!sale && !!filters.pending);
	const local = useMemo<CustomerStats>(() => {
		const per = rows.map((c) => ({ c, s: custStats(c, bookings) }));
		const live = (cid: string) => bookings.filter((b) => b.cust === cid && ["booked", "ready_to_deliver", "delivered"].includes(b.status)).length;
		return {
			total: rows.length,
			new_this_month: rows.filter(registeredThisMonth).length,
			sales_amount: rows.reduce((t, c) => t + saleStats(c, sales).amount, 0),
			active_rentals: rows.reduce((t, c) => t + live(c.id), 0),
			repeat_customers: per.filter((x) => x.s.live > 1).length,
			with_pending: per.filter((x) => x.s.pending > 0).length,
			pending_amount: per.reduce((t, x) => t + Math.max(0, x.s.pending), 0)
		};
	}, [rows, bookings, sales]);
	const shown = narrowed ? local : st;

	const pendingOf = (c: Customer) => custStats(c, bookings).pending;
	const del = () => {
		if (!picked) return;
		const used = bookings.some((b) => b.cust === picked.id) || sales.some((s) => s.cust === picked.name);
		setConfirm(false);
		if (used) return toast("This customer has bookings or sales and cannot be deleted");
		dispatch(removeCustomer(picked.id));
		customerRemoveOnServer(picked.id);
		setPicked(null);
	};

	return (
		<>
			<Screen
				title="Customers"
				root
				swipe={swipe}
				top={<CustomersTop />}
				right={<><ExportAction path="/customer" name={sale ? "sale-customers" : "customers"} title="Download customers" query={exportQuery({ type: kind, search: q, branch_id: filters.branch, from_date: filters.from, to_date: filters.to, pending_only: !sale && !!filters.pending, filters: customerFilters({ sale, search: q, branch: filters.branch ? branches.find((b) => b.id === filters.branch)?.name : "", from: filters.from, to: filters.to, pendingOnly: !sale && !!filters.pending }) })} /><HeaderAction icon="plus" label={sale ? "Add sale customer" : "Add customer"} onPress={() => { setPicked(null); setForm("add"); }} /></>}
				list={{
					data: rows,
					joined: true,
					keyOf: (c) => c.id,
					// A row is only the essentials: name, customer ID and phone. Everything else is on the customer's own page.
					render: (c) => (
						<ListItem
							avatar={c.name}
							title={c.name}
							subtitle={`${c.code} · ${c.phone}`}
							right={!sale && pendingOf(c) > 0 ? <AppText weight="medium" style={{ color: colors.danger }}>{money(pendingOf(c))}</AppText> : undefined}
							onPress={sale ? () => setPicked(c) : () => router.push({ pathname: "/customer/[id]", params: { id: c.id } })}
						/>
					),
					empty: <Empty text={sale ? "No sale customers yet" : "No customers found"} />
				}}
			>
				<View style={{ marginBottom: 16 }}>
					{sale ? (
						<KpiGrid>
							<Half><Kpi label="Sale customers" value={num(shown?.total)} /></Half>
							<Half><Kpi label="New this month" value={num(shown?.new_this_month)} color="success" /></Half>
							<Half><Kpi label="Total sales amount" value={shown ? money(shown.sales_amount ?? 0) : "-"} /></Half>
						</KpiGrid>
					) : (
						<KpiGrid>
							<Half><Kpi label="Total customers" value={num(shown?.total)} /></Half>
							<Half><Kpi label="New this month" value={num(shown?.new_this_month)} color="success" /></Half>
							<Half><Kpi label="Active rentals" value={num(shown?.active_rentals)} /></Half>
							<Half><Kpi label="Repeat customers" value={num(shown?.repeat_customers)} /></Half>
							<Half><Kpi label="Pending payments" value={num(shown?.with_pending)} hint={shown ? money(shown.pending_amount ?? 0) + " to collect" : undefined} color={shown && shown.with_pending > 0 ? "warning" : undefined} /></Half>
						</KpiGrid>
					)}
				</View>
			</Screen>

			<CustomerFormSheet visible={form !== ""} sale={sale} customer={form === "edit" ? picked ?? undefined : undefined} onClose={() => { setForm(""); setPicked(null); }} />

			<Sheet visible={!!picked && form === "" && !confirm} title={picked?.name ?? ""} onClose={() => setPicked(null)}>
				<PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => setForm("edit")} />
				<PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => setConfirm(true)} />
			</Sheet>
			<ConfirmSheet visible={confirm} title="Delete customer" text={`Delete ${picked?.name ?? "this customer"}? A customer with bookings, invoices or sales cannot be deleted. This cannot be undone.`} label="Delete" onClose={() => setConfirm(false)} onConfirm={del} />
		</>
	);
}

// The one Customers page. Rental / Sale is state, so the switch swaps the list in place.
export default function CustomersPage() {
	return <CustomersKindPage kind={useCustomerKind()} />;
}
