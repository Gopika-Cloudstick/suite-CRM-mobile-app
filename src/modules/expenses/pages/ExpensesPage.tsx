import { useState } from "react";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Card } from "@/common/components/ui/Card";
import { BarList } from "@/common/components/ui/Feedback";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Half, Kpi, KpiGrid, ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Section } from "@/common/components/ui/Section";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBranch } from "@/common/hooks/useLookups";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addExpense } from "../store/expenseSlice";

export default function ExpensesPage() {
	const dispatch = useAppDispatch();
	const branch = useBranch();
	const { expenses, categories } = useAppSelector((s) => s.expenses);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("expenses");
	const [q, setQ] = useState("");
	const [form, setForm] = useState(false);
	const blank = { date: TODAY, branch: branch.id, cat: "", amount: "", mode: "cash", notes: "" };
	const [f, setF] = useState(blank);
	useOnOpen(form, () => { setF({ ...blank }); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const total = expenses.reduce((s, e) => s + e.amount, 0);
	const byCat: Record<string, number> = {};
	expenses.forEach((e) => { byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; });
	const rows = expenses.filter((e) => (e.cat + e.notes + e.voucher).toLowerCase().includes(q.toLowerCase()));
	const open = (id: string) => router.push({ pathname: "/voucher/[id]", params: { id } });

	const save = () => {
		if (!f.cat) return toast("Select a category");
		if (!(+f.amount > 0)) return toast("Enter the amount");
		dispatch(addExpense({ id: "x" + Date.now(), voucher: "VCH-" + (89 + expenses.length - 4), date: f.date, cat: f.cat, amount: +f.amount, mode: f.mode, branch: f.branch, notes: f.notes }));
		setForm(false);
		toast("Expense saved");
	};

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
						: <ListItem title={e.cat} subtitle={`${e.voucher} · ${dfmt(e.date)} · ${titleCase(e.mode)}`} right={<AppText weight="bold" color="danger">- {money(e.amount)}</AppText>} onPress={() => open(e.id)} />,
					empty: <Empty text="No expenses found" />
				}}
			>
				{tabs}
				{tab === "expenses" ? <SearchBox value={q} onChangeText={setQ} placeholder="Category, voucher or remarks" /> : null}
				{tab === "overview" ? (
					<>
						<KpiGrid><Half><Kpi label="Total expenses" value={money(total)} /></Half><Half><Kpi label="This month" value={money(54400)} /></Half></KpiGrid>
						<Section title="By category" />
						<Card style={{ marginTop: 0 }}><BarList rows={Object.entries(byCat)} fmt={money} /></Card>
					</>
				) : null}
			</Screen>
			<Sheet visible={form} title="Add expense" onClose={() => setForm(false)}>
				<DateField label="Date" req max={TODAY} value={f.date} onChange={p("date")} />
				<SelectField label="Branch" value={f.branch} onChange={p("branch")} options={branches.map((b) => [b.id, b.name])} />
				<SelectField label="Category" req value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
				<TextField label="Amount" req keyboard="decimal-pad" value={f.amount} onChange={p("amount")} />
				<SelectField label="Payment mode" value={f.mode} onChange={p("mode")} options={PAY_MODES} />
				<TextField label="Remarks" multiline value={f.notes} onChange={p("notes")} />
				<Button label="Save expense" block onPress={save} />
			</Sheet>
		</>
	);
}
