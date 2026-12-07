import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchFilter } from "@/common/components/ui/FindList";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { useBookings, useCan, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt, money, plural } from "@/common/utils/format";
import { balOf, invTotal, rentalOf } from "@/modules/bookings/utils/bookingMath";
import { InvoiceViewer } from "@/modules/bookings/components/InvoiceViewer";
import { InvoiceEditSheet } from "../components/InvoiceEditSheet";
import { InvoiceStatusSheet } from "../components/InvoiceStatusSheet";
import { InvoiceFilterSheet } from "../components/InvoiceFilterSheet";
import { invoiceFilterCount, matchesInvoiceFilters, noInvoiceFilters, type InvoiceFilters } from "../utils/invoiceFilters";

export default function InvoicesPage() {
	const bookings = useBookings();
	const customers = useCustomers();
	const garments = useGarments();
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<InvoiceFilters>(noInvoiceFilters);
	const [filterSheet, setFilterSheet] = useState(false);

	const query = q.trim().toLowerCase();
	const digits = q.replace(/[\s+-]/g, "");
	const nFilters = invoiceFilterCount(filters);
	const custOf = (id: string) => customers.find((c) => c.id === id);

	const rows = bookings.filter((b) => {
		if (!b.invoice || !matchesInvoiceFilters(b, filters)) return false;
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



	// Tapping an invoice opens its PDF straight away; the invoice page (payments, discount, edit, cancel) is the "Details" link on the row.
	// Looked up by id so the PDF, the edit sheet and the cancel sheet always see the latest booking after a change.
	const can = useCan();
	const [viewingId, setViewingId] = useState("");
	const [sheet, setSheet] = useState<"" | "edit" | "status">("");
	const [sheetId, setSheetId] = useState("");
	const viewing = bookings.find((x) => x.id === viewingId && x.invoice) ?? null;
	const sheetBooking = bookings.find((x) => x.id === sheetId && x.invoice) ?? null;
	const setViewing = (b: { id: string } | null) => setViewingId(b?.id ?? "");
	// The PDF closes first, then the sheet opens, so two modals are never on screen together.
	const openSheet = (kind: "edit" | "status") => {
		setSheetId(viewingId);
		setViewingId("");
		setTimeout(() => setSheet(kind), 350);
	};
	const actions = viewing && viewing.invoice!.status === "active" && can("Invoice", "change")
		? [{ label: "Edit invoice", onPress: () => openSheet("edit") }, { label: "Cancel invoice", variant: "danger" as const, onPress: () => openSheet("status") }]
		: undefined;
	const details = (id: string) => router.push({ pathname: "/invoice/[id]", params: { id } });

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
						return (
							<ListItem
								title={inv.no}
								subtitle={`${custOf(b.cust)?.name ?? "-"} · ${dfmt(inv.date)}`}
								right={<><Badge status={inv.status} label={inv.status === "changed" ? "Changed" : undefined} /><AppText size="sm" weight="bold">{money(invTotal(b))}</AppText>{balOf(b) ? <AppText size="sm" color="danger">Bal {money(balOf(b))}</AppText> : null}<AppText size="sm" weight="semibold" color="primary" onPress={() => details(b.id)}>Details</AppText></>}
								onPress={() => setViewing(b)}
							/>
						);
					},
					empty: <Empty text="No invoices found" />
				}}
			>
				<View style={{ marginBottom: 12 }}>
					<StatTiles items={[
						{ label: "Invoices", value: rows.length, icon: "receipt", color: "primary" },
						{ label: "Billed", value: money(rows.reduce((t, b) => t + invTotal(b), 0)), icon: "wallet", badge: "₹", color: "primary" },
						{ label: "Outstanding", value: money(rows.reduce((t, b) => t + balOf(b), 0)), icon: "alert", color: "primary" }
					]} />
				</View>
				<SearchFilter value={q} onChange={setQ} placeholder="Invoice, name or phone" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
				{summary ? (
					<Card collapsible title="Customer summary">
						<AppText weight="bold">{summary.c.name} ({summary.c.phone})</AppText>
						<AppText size="sm" color={summary.pendingTotal > 0 ? "danger" : "muted"} style={{ marginBottom: 6 }}>Pending balance {money(summary.pendingTotal)} on {plural(summary.pendingCount, "invoice")}</AppText>
						{summary.invoiced.length === 0 ? <AppText color="muted">No invoices for this phone number.</AppText> : summary.invoiced.map((b) => (
							<View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, paddingVertical: 6 }}>
								<AppText weight="semibold" onPress={() => setViewing(b)} style={{ flex: 1 }}>{b.invoice!.no}</AppText>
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
			{viewing ? <InvoiceViewer booking={viewing} visible onClose={() => setViewing(null)} actions={actions} /> : null}
			{sheetBooking ? (
				<>
					<InvoiceEditSheet booking={sheetBooking} visible={sheet === "edit"} onClose={() => setSheet("")} />
					<InvoiceStatusSheet booking={sheetBooking} visible={sheet === "status"} onClose={() => setSheet("")} />
				</>
			) : null}
			<InvoiceFilterSheet visible={filterSheet} value={filters} onApply={setFilters} onClose={() => setFilterSheet(false)} />
		</>
	);
}
