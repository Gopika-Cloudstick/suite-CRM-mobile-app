import { useState } from "react";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Card } from "@/common/components/ui/Card";
import { BarList } from "@/common/components/ui/Feedback";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Section } from "@/common/components/ui/Section";
import { TODAY } from "@/common/config/appConfig";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { ExpenseFormSheet } from "../components/ExpenseFormSheet";

export default function ExpensesPage() {
	const { expenses } = useAppSelector((s) => s.expenses);
	const [tab, setTab] = useState("expenses");
	const [q, setQ] = useState("");
	const [form, setForm] = useState(false);

	const total = expenses.reduce((s, e) => s + e.amount, 0);
	const byCat: Record<string, number> = {};
	expenses.forEach((e) => { byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; });
	const rows = expenses.filter((e) => (e.cat + e.notes + e.voucher).toLowerCase().includes(q.toLowerCase()));
	const open = (id: string) => router.push({ pathname: "/voucher/[id]", params: { id } });

	// Figures for today and for the current month come from the expenses themselves.
	const today = expenses.filter((e) => e.date === TODAY).reduce((s, e) => s + e.amount, 0);
	const month = expenses.filter((e) => e.date.slice(0, 7) === TODAY.slice(0, 7)).reduce((s, e) => s + e.amount, 0);

	const tabs = <Segmented value={tab} onChange={setTab} options={[["overview", "Overview"], ["expenses", "Expenses"], ["vouchers", "Vouchers"]]} />;

	return (
		<>
			<Screen
				title="Expenses"
				fab={tab !== "overview" ? { label: "Add expense", onPress: () => setForm(true) } : undefined}
				list={tab === "overview" ? undefined : {
					data: tab === "vouchers" ? expenses : rows,
					keyOf: (e) => e.id,
					render: (e) => tab === "vouchers"
						? <ListItem title={e.voucher} subtitle={`${e.cat} · ${dfmt(e.date)}`} right={<AppText weight="bold">{money(e.amount)}</AppText>} onPress={() => open(e.id)} />
						: <ListItem title={e.cat} subtitle={`${e.voucher} · ${dfmt(e.date)} · ${titleCase(e.mode)}`} right={<AppText weight="bold" color="danger">{"−"}{money(e.amount)}</AppText>} onPress={() => open(e.id)} />,
					empty: <Empty text="No expenses found" />
				}}
			>
				{tabs}
				{tab === "expenses" ? <SearchBox value={q} onChangeText={setQ} placeholder="Category, voucher or remarks" /> : null}
				{tab === "overview" ? (
					<>
						<KpiGrid><Half><Kpi label="Total expenses" value={money(total)} hint={`${expenses.length} vouchers`} /></Half><Half><Kpi label="This month" value={money(month)} /></Half><Half><Kpi label="Today" value={money(today)} /></Half></KpiGrid>
						<Section title="By category" />
						<Card style={{ marginTop: 0 }}><BarList rows={Object.entries(byCat)} fmt={money} /></Card>
					</>
				) : null}
			</Screen>
			<ExpenseFormSheet visible={form} onClose={() => setForm(false)} />
		</>
	);
}
