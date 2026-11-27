import { useState } from "react";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { ChipRow, Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useBookings, useCustomers } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { DiscountList } from "../components/DiscountList";

export default function InvoicesPage() {
	const bookings = useBookings();
	const customers = useCustomers();
	const [tab, setTab] = useState("invoices");
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");

	const rows = bookings.filter((b) => b.invoice && (status === "all" || b.invoice.status === status) && (b.invoice.no + (customers.find((c) => c.id === b.cust)?.name ?? "") + b.id).toLowerCase().includes(q.toLowerCase()));
	const tabs = <Segmented value={tab} onChange={setTab} options={[["invoices", "Invoices"], ["discounts", "Discount approvals"]]} />;

	if (tab === "discounts") return <Screen title="Invoices">{tabs}<DiscountList /></Screen>;

	return (
		<Screen
			title="Invoices"
			list={{
				data: rows,
				keyOf: (b) => b.id,
				render: (b) => (
					<ListItem
						title={`${b.invoice!.no} · ${customers.find((c) => c.id === b.cust)?.name}`}
						subtitle={`${dfmt(b.invoice!.date)} · ${b.id} · Paid ${money(paidOf(b))}`}
						right={<><Badge status={b.invoice!.status} /><AppText size="sm" weight="bold">{money(invTotal(b))}</AppText>{balOf(b) ? <AppText size="sm" color="danger">Bal {money(balOf(b))}</AppText> : null}</>}
						onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })}
					/>
				),
				empty: <Empty text="No invoices found" />
			}}
		>
			{tabs}
			<SearchBox value={q} onChangeText={setQ} placeholder="Invoice, customer or booking" />
			<ChipRow value={status} onChange={setStatus} options={[["all", "All"], ["active", "Active"], ["cancelled", "Cancelled"], ["closed", "Closed"], ["changed", "Changed"]]} />
		</Screen>
	);
}
