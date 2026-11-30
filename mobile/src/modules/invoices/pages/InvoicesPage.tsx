import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useBookings, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt, money, plural } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { balOf, invTotal, paidOf, rentalOf } from "@/modules/bookings/utils/bookingMath";
import { InvoiceFilterSheet } from "../components/InvoiceFilterSheet";
import { invoiceFilterCount, matchesInvoiceFilters, noInvoiceFilters, type InvoiceFilters } from "../utils/invoiceFilters";
import { advancePaid, lastPayment } from "../utils/invoiceMath";

export default function InvoicesPage() {
	const bookings = useBookings();
	const customers = useCustomers();
	const garments = useGarments();
	const branches = useAppSelector((s) => s.branches.branches);
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<InvoiceFilters>(noInvoiceFilters);
	const [filterSheet, setFilterSheet] = useState(false);

	const query = q.trim().toLowerCase();
	const digits = q.replace(/[\s+-]/g, "");
	const nFilters = invoiceFilterCount(filters);
	const custOf = (id: string) => customers.find((c) => c.id === id);

	const rows = bookings.filter((b) => {
		if (!b.invoice || (status !== "all" && b.invoice.status !== status) || !matchesInvoiceFilters(b, filters)) return false;
		const c = custOf(b.cust);
		return (b.invoice.no + (c?.name ?? "") + (c?.phone ?? "") + b.id).toLowerCase().includes(query);
	});

	// A phone number typed in the search shows that customer's invoices and bookings that have none (the website's customer summary).
	const summary = useMemo(() => {
		if (!/^\d{7,}$/.test(digits)) return null;
		const c = customers.find((x) => x.phone.includes(digits));
		if (!c) return null;
		const own = bookings.filter((b) => b.cust === c.id);
		const invoiced = own.filter((b) => b.invoice);
		const pending = invoiced.filter((b) => b.invoice!.status === "active" && balOf(b) > 0);
		return { c, invoiced, pendingTotal: pending.reduce((s, b) => s + balOf(b), 0), pendingCount: pending.length, without: own.filter((b) => !b.invoice && b.status !== "cancelled") };
	}, [digits, customers, bookings]);



	const open = (id: string) => router.push({ pathname: "/invoice/[id]", params: { id } });

	return (
		<>
			<Screen
				title="Invoices"
				list={{
					data: rows,
					joined: true,
					keyOf: (b) => b.id,
					render: (b) => {
						const inv = b.invoice!;
						const last = lastPayment(b);
						const c = custOf(b.cust);
						return (
							<ListItem
								title={`${inv.no} · ${c?.name}`}
								subtitle={`${dfmt(inv.date)} · ${c?.phone} · ${b.id} · ${branches.find((x) => x.id === b.branch)?.name ?? ""}`}
								lines={[
									`Advance ${money(advancePaid(b))} · Paid ${money(paidOf(b))}`,
									...(last ? [`Last payment ${money(last.amt)} on ${dfmt(last.date)} (${plural(inv.payments.length, "payment")})`] : []),
									`Created by ${inv.by || b.handledBy || "-"}`
								]}
								right={<><Badge status={inv.status} label={inv.status === "changed" ? "Changed" : undefined} /><AppText size="sm" weight="bold">{money(invTotal(b))}</AppText>{balOf(b) ? <AppText size="sm" color="danger">Bal {money(balOf(b))}</AppText> : null}</>}
								onPress={() => open(b.id)}
							/>
						);
					},
					empty: <Empty text="No invoices found" />
				}}
			>
				<SearchBox value={q} onChangeText={setQ} placeholder="Invoice no, customer or phone" />
				<ChipRow value={status} onChange={setStatus} options={[["all", "All"], ["active", "Active"], ["cancelled", "Cancelled"], ["closed", "Closed"], ["changed", "Changed"]]} />
				<ChipRow options={[["f", nFilters ? `Filters (${nFilters})` : "Filters"]]} value={nFilters ? "f" : ""} onChange={() => setFilterSheet(true)} bleed={false} />
				{summary ? (
					<Card title="Customer summary">
						<AppText weight="bold">{summary.c.name} ({summary.c.phone})</AppText>
						<AppText size="sm" color={summary.pendingTotal > 0 ? "danger" : "muted"} style={{ marginBottom: 6 }}>Pending balance {money(summary.pendingTotal)} on {plural(summary.pendingCount, "invoice")}</AppText>
						{summary.invoiced.length === 0 ? <AppText color="muted">No invoices for this phone number.</AppText> : summary.invoiced.map((b) => (
							<View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, paddingVertical: 6 }}>
								<AppText weight="semibold" onPress={() => open(b.id)} style={{ flex: 1 }}>{b.invoice!.no}</AppText>
								<AppText size="sm" color="muted">{dfmt(b.invoice!.date)}</AppText>
								<AppText size="sm">{money(invTotal(b))}</AppText>
								<AppText size="sm" color={balOf(b) > 0 ? "danger" : "muted"}>Bal {money(balOf(b))}</AppText>
								<Badge status={b.invoice!.status} />
							</View>
						))}
						{summary.without.length ? <AppText weight="bold" style={{ marginTop: 8 }}>Bookings without an invoice</AppText> : null}
						{summary.without.map((b) => (
							<View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 6 }}>
								<AppText weight="semibold" onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })}>{b.id}</AppText>
								<AppText size="sm" color="muted">Pickup {dfmt(b.pickup)}</AppText>
								<AppText size="sm">{money(rentalOf(b, garments))}</AppText>
							</View>
						))}
					</Card>
				) : null}
			</Screen>
			<InvoiceFilterSheet visible={filterSheet} value={filters} onApply={setFilters} onClose={() => setFilterSheet(false)} />
		</>
	);
}
