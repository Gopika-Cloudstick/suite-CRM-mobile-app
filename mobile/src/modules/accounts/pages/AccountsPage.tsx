import { useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Segmented } from "@/common/components/ui/Chips";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { RangeChips } from "@/common/components/ui/RangeChips";
import { money } from "@/common/utils/format";
import { demoDayBilling } from "../demo/demo-accounts";

export default function AccountsPage() {
	const [range, setRange] = useState("7d");
	const [tab, setTab] = useState("overview");

	const kpis: [string, string | number, "success" | "warning" | undefined][] = [
		["Payment received (gross)", money(148200), "success"],
		["Refunded / returned", money(6800), undefined],
		["Net cash collected", money(141400), "success"],
		["Total billing", money(155000), undefined],
		["Invoices generated", 24, undefined],
		["Advance collected", money(62000), undefined],
		["Outstanding balance", money(35700), "warning"]
	];

	return (
		<Screen title="Accounts">
			<RangeChips value={range} onChange={setRange} />
			<View style={{ height: 12 }} />
			<Segmented value={tab} onChange={setTab} options={[["overview", "Overview"], ["day", "Day-wise billing"]]} />
			{tab === "overview" ? (
				<KpiGrid>{kpis.map(([l, v, c]) => <Half key={l}><Kpi label={l} value={v} color={c} /></Half>)}</KpiGrid>
			) : (
				<View style={{ gap: 12 }}>
					{demoDayBilling.map((r) => (
						<ListItem key={r.day} title={r.day} subtitle={`${r.invoices} invoices`} right={<><AppText weight="bold">{money(r.billed)}</AppText><AppText size="sm" color="muted">Collected {money(r.collected)}</AppText></>} />
					))}
				</View>
			)}
		</Screen>
	);
}
