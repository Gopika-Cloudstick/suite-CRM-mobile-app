import { useMemo, useState } from "react";
import { customerRemoveOnServer } from "@/common/api/writes";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Empty } from "@/common/components/ui/Empty";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { PickRow, ListItem } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBookings, useScopedCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { TODAY } from "@/common/config/appConfig";
import { saleTotal } from "@/modules/sales/utils/saleMath";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { removeCustomer } from "../store/customerSlice";
import type { Customer } from "../types/customer.types";
import { custStats } from "../utils/customerStats";
import { useCustomerFilters, useCustomerKind, useCustomersQuery, useCustomersTopHeight } from "../utils/customersUi";

// One of the two Customers pages. The Rental / Sale switch and search are pinned above the pager (CustomersTop),
// so each page is only its own stats and list, and swiping between them is the pager's own swipe.
function CustomersKindPage({ kind }: { kind: "rental" | "sale" }) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const customers = useScopedCustomers();
	const bookings = useBookings();
	const sales = useAppSelector((s) => s.sales.sales);
	const q = useCustomersQuery().toLowerCase();
	const topH = useCustomersTopHeight();
	const filters = useCustomerFilters();
	const [form, setForm] = useState<"" | "add" | "edit">("");
	const [picked, setPicked] = useState<Customer | null>(null);
	const [confirm, setConfirm] = useState(false);
	const sale = kind === "sale";

	const ofKind = useMemo(() => customers.filter((c) => c.type === kind || (kind === "sale" && !!c.alsoSale)), [customers, kind]);
	const rows = useMemo(() => {
		let r = ofKind.filter((c) => (c.name + c.phone + c.code + c.email).toLowerCase().includes(q));
		if (filters.branch) r = r.filter((c) => c.branch === filters.branch);
		if (filters.from) r = r.filter((c) => c.since >= filters.from);
		if (filters.to) r = r.filter((c) => c.since <= filters.to);
		if (!sale && filters.pending) r = r.filter((c) => custStats(c, bookings).pending > 0);
		return r;
	}, [ofKind, bookings, q, filters, sale]);

	const pendingOf = (c: Customer) => custStats(c, bookings).pending;
	const dueRows = sale ? [] : ofKind.filter((c) => pendingOf(c) > 0);
	const dueTotal = dueRows.reduce((t, c) => t + pendingOf(c), 0);
	// Sale customers: who joined this month, and what their completed sales add up to.
	const newThisMonth = sale ? ofKind.filter((c) => c.since.slice(0, 7) === TODAY.slice(0, 7)).length : 0;
	const salesTotal = useMemo(() => {
		if (!sale) return 0;
		const names = new Set(ofKind.map((c) => c.name));
		return sales.filter((x) => x.status === "completed" && names.has(x.cust)).reduce((t, x) => t + saleTotal(x), 0);
	}, [sale, ofKind, sales]);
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
				refreshOffset={topH}
				right={<><ExportAction path="/customer" name={sale ? "sale-customers" : "customers"} title="Download customers" query={exportQuery({ type: kind, search: q, branch_id: filters.branch, from_date: filters.from, to_date: filters.to, pending_only: !sale && !!filters.pending })} /><HeaderAction icon="plus" label={sale ? "Add sale customer" : "Add customer"} onPress={() => { setPicked(null); setForm("add"); }} /></>}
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
				<View style={{ height: Math.max(0, topH - 16) }} />
				<View style={{ marginBottom: 16 }}>
					<StatTiles items={sale ? [{ label: "Customers", value: ofKind.length, icon: "users", color: "primary" }, { label: "New this month", value: newThisMonth, icon: "plus", color: "primary" }, { label: "Total sales", value: money(salesTotal), icon: "wallet", badge: "₹", color: "primary" }] : [{ label: "Customers", value: ofKind.length, icon: "users", color: "primary" }, { label: "With dues", value: dueRows.length, icon: "alert", color: "primary" }, { label: "Pending", value: money(dueTotal), icon: "wallet", badge: "₹", color: "primary" }]} />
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
