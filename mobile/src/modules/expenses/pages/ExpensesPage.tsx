import { expenseCategoryActiveOnServer, expenseCategoryDeleteOnServer, expenseDeleteOnServer } from "@/common/api/writes";
import { expenseCatIds } from "@/common/api/mappers";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { expenseFilters } from "@/common/utils/exportFilters";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { SwitchRow } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet, ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, ListItem, PickRow } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { SearchFilter } from "@/common/components/ui/FindList";
import { Section } from "@/common/components/ui/Section";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useCan, useScope, useScopedExpenses } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { spacing } from "@/common/theme/tokens";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { CategoryFormSheet } from "../components/CategoryFormSheet";
import { ExpenseFilterSheet, type ExpenseFilterField, type ExpenseFilters } from "../components/ExpenseFilterSheet";
import { ExpenseFormSheet } from "../components/ExpenseFormSheet";
import { VoucherCreateSheet } from "../components/VoucherCreateSheet";
import type { Expense } from "../types/expense.types";
import { byWeek, inRange, modeLabel, monthEnd, monthStart, rangeLabel } from "../utils/expenseMath";

type Tab = "overview" | "expenses" | "vouchers" | "categories";

const none: ExpenseFilters = { from: "", to: "", branch: "", cat: "", mode: "" };
// Like the website, the Expenses tab starts on the current month.
const monthly = (): ExpenseFilters => ({ ...none, from: monthStart(), to: monthEnd() });

const FIELDS: Record<Exclude<Tab, "categories">, ExpenseFilterField[]> = {
	overview: ["dates", "branch"],
	expenses: ["dates", "branch", "category", "mode"],
	vouchers: ["dates", "branch", "category"]
};

export default function ExpensesPage() {
	const { colors } = useTheme();
	const can = useCan();
	const scope = useScope();
	const expenses = useScopedExpenses();
	const categories = useAppSelector((s) => s.expenses.categories);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState<Tab>("expenses");
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<Record<Exclude<Tab, "categories">, ExpenseFilters>>({ overview: none, expenses: monthly(), vouchers: none });
	const [filterSheet, setFilterSheet] = useState(false);
	const [form, setForm] = useState<Expense | "new" | null>(null);
	const [menu, setMenu] = useState<Expense | null>(null);
	const [del, setDel] = useState<Expense | null>(null);
	const [voucherFor, setVoucherFor] = useState<Expense | null>(null);
	const [cat, setCat] = useState<string | "new" | null>(null);
	const [catDel, setCatDel] = useState<string | null>(null);
	const change = can("Expense", "change");
	const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "-";
	const f = tab === "categories" ? none : filters[tab];

	// Every filter except the date range. "This month" is a fixed period, so it counts within this; the other cards also apply the range.
	const matched = useMemo(() => {
		const text = q.trim().toLowerCase();
		return expenses.filter((e) => {
			if (f.branch && e.branch !== f.branch) return false;
			if (f.cat && e.cat !== f.cat) return false;
			if (f.mode && e.mode !== f.mode) return false;
			if (tab === "vouchers" && !e.voucher) return false;
			if (!text) return true;
			const hay = [e.code, e.cat, e.notes, e.voucher?.no, e.voucher?.by, e.voucher?.details, e.bank, modeLabel(e.mode)].join(" ").toLowerCase();
			return text.split(/\s+/).every((w) => hay.includes(w));
		});
	}, [expenses, f.branch, f.cat, f.mode, q, tab]);
	const filtered = useMemo(() => matched.filter((e) => inRange(e.date, f.from, f.to)), [matched, f.from, f.to]);

	const total = filtered.reduce((s, e) => s + e.amount, 0);
	const nFilters = tab === "categories" ? 0 : [f.from, f.to, f.branch, f.cat, f.mode].filter(Boolean).length - (tab === "expenses" && f.from === monthStart() && f.to === monthEnd() ? 2 : 0);
	const initial = tab === "expenses" ? monthly() : none;
	const catRows = categories.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
	const used = (name: string) => expenses.some((e) => e.cat === name);

	const today = filtered.filter((e) => e.date === TODAY).reduce((s, e) => s + e.amount, 0);
	const monthTotal = matched.filter((e) => e.date.slice(0, 7) === TODAY.slice(0, 7)).reduce((s, e) => s + e.amount, 0);
	const weeks = byWeek(filtered);

	const openVoucher = (e: Expense) => router.push({ pathname: "/voucher/[id]", params: { id: e.id } });
	const removeCategory = () => {
		if (!catDel) return;
		const name = catDel;
		setCatDel(null);
		if (used(name)) return toast("A category already used by expenses cannot be deleted; deactivate it instead");
		void expenseCategoryDeleteOnServer(name);
	};

	const swipe = useTabSwipe(["overview", "expenses", "vouchers", "categories"], tab, (k) => { setTab(k as Tab); setQ(""); });
	const tabs = (
		<Segmented
			value={tab}
			onChange={(k) => { setTab(k as Tab); setQ(""); }}
			options={[["overview", "Overview"], ["expenses", "Expenses"], ["vouchers", "Vouchers"], ["categories", "Categories"]]}
		/>
	);
	const filterRow = tab === "categories" ? null : (
		<View style={{ marginTop: spacing.s3, marginBottom: spacing.s3, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
			{tab === "expenses" || !(f.from || f.to) ? null : <AppText size="sm" color="muted" style={{ flex: 1 }} numberOfLines={1}>{rangeLabel(f.from, f.to)}</AppText>}
		</View>
	);

	const listProps = tab === "expenses"
		? {
			data: filtered,
			keyOf: (e: Expense) => e.id,
			render: (e: Expense) => (
				<ListItem
					title={e.cat}
					subtitle={`${e.code} · ${dfmt(e.date)}`}
					lines={[`${modeLabel(e.mode)}${e.bank ? " - " + e.bank : ""}${e.voucher ? " · " + e.voucher.no : ""}`, ...(scope.isBound ? [] : [branchName(e.branch)])]}
					right={<AppText weight="bold" color="danger">{"−"}{money(e.amount)}</AppText>}
					onPress={() => setMenu(e)}
				/>
			),
			empty: <Empty text="No expenses found" />
		}
		: tab === "vouchers"
			? {
				data: filtered,
				keyOf: (e: Expense) => e.id,
				render: (e: Expense) => (
					<ListItem
						title={e.voucher!.no}
						subtitle={`${e.cat} · ${dfmt(e.voucher!.date)}`}
						lines={[`${modeLabel(e.mode)}${e.bank ? " - " + e.bank : ""}`, `Authorised by ${e.voucher!.by || "-"}`, ...(scope.isBound ? [] : [branchName(e.branch)])]}
						right={<AppText weight="bold">{money(e.amount)}</AppText>}
						onPress={() => openVoucher(e)}
					/>
				),
				empty: <Empty text="No vouchers found" />
			}
			: tab === "categories"
				? {
					data: catRows,
					keyOf: (c: { name: string }) => c.name,
					render: (c: { name: string; active: boolean }) => (
						<Card style={{ marginTop: 0, gap: 6 }}>
							<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
								<AppText weight="bold" style={{ flex: 1 }}>{c.name}</AppText>
								<AppText size="sm" color="muted">{expenses.filter((e) => e.cat === c.name).length} expenses</AppText>
							</View>
							{change ? <SwitchRow label={c.active ? "Active" : "Inactive"} value={c.active} onChange={(v) => void expenseCategoryActiveOnServer(c.name, v)} /> : <Pill label={c.active ? "Active" : "Inactive"} color={c.active ? "success" : "muted"} />}
							{change ? (
								<View style={{ flexDirection: "row", gap: spacing.s2 }}>
									<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => setCat(c.name)} />
									<Button label="Delete" size="sm" variant="danger" flex={1} onPress={() => setCatDel(c.name)} />
								</View>
							) : null}
						</Card>
					),
					empty: <Empty text="No categories found" />
				}
				: undefined;

	return (
		<>
			<Screen swipe={swipe}
				title="Expenses"
				right={tab === "categories" ? undefined : <ExportAction path="/expense" name="expenses" title="Download expenses" query={exportQuery({ search: q.trim(), from: f.from, to: f.to, branch_id: f.branch, category_id: f.cat ? expenseCatIds.get(f.cat) : "", payment_mode: f.mode, filters: expenseFilters({ search: q.trim(), from: f.from, to: f.to, branch: f.branch ? branchName(f.branch) : "", category: f.cat, mode: f.mode }) })} />}
				fab={change && tab === "expenses" ? { label: "Add expense", onPress: () => setForm("new") } : change && tab === "categories" ? { label: "Add category", onPress: () => setCat("new") } : undefined}
				list={listProps as never}
			>
				{tabs}
				{tab === "overview" ? (
					<>
						{filterRow}
						<KpiGrid>
							<Half><Kpi label="Today" value={money(today)} /></Half>
							<Half><Kpi label="This month" value={money(monthTotal)} /></Half>
							<Half><Kpi label="Vouchers" value={filtered.filter((e) => e.voucher).length} hint={f.from || f.to ? "In the selected range" : "All time"} /></Half>
							<Half><Kpi label="Total" value={money(total)} hint={`${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`} /></Half>
						</KpiGrid>
						<Section title="Weekly summary" />
						<Card style={{ marginTop: 0 }}>
							{weeks.length ? weeks.map((w, i) => (
								<View key={w.label} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: i === weeks.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 12 }}>
									<AppText style={{ flex: 1 }}>{w.label}</AppText>
									<AppText size="sm" color="muted">{w.count} {w.count === 1 ? "expense" : "expenses"}</AppText>
									<AppText weight="bold">{money(w.total)}</AppText>
								</View>
							)) : <AppText color="muted">No expenses in this range</AppText>}
						</Card>
					</>
				) : null}
				{tab === "expenses" ? (
					<>
						<SearchFilter value={q} onChange={setQ} placeholder="Category, voucher, notes" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
						{filterRow}
						<View style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 16, padding: spacing.s4, marginBottom: spacing.s3, ...shadow("sm"), flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
							<View style={{ flex: 1 }}>
								<AppText size="sm" color="muted">Total for {rangeLabel(f.from, f.to)}</AppText>
								<AppText size="xl" weight="heavy">{money(total)}</AppText>
							</View>
							<AppText size="sm" color="muted">{filtered.length} {filtered.length === 1 ? "entry" : "entries"}</AppText>
						</View>
					</>
				) : null}
				{tab === "vouchers" ? <><SearchFilter value={q} onChange={setQ} placeholder="Voucher, category, notes" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />{filterRow}</> : null}
				{tab === "categories" ? <SearchBox value={q} onChangeText={setQ} placeholder="Search categories" /> : null}
			</Screen>

			{tab === "categories" ? null : <ExpenseFilterSheet visible={filterSheet} value={f} initial={initial} fields={FIELDS[tab]} onClose={() => setFilterSheet(false)} onApply={(v) => setFilters((all) => ({ ...all, [tab]: v }))} />}
			<ExpenseFormSheet visible={form !== null} expense={form && form !== "new" ? form : null} onClose={() => setForm(null)} />
			<VoucherCreateSheet expense={voucherFor} onClose={() => setVoucherFor(null)} />
			<CategoryFormSheet visible={cat !== null} category={cat && cat !== "new" ? cat : undefined} onClose={() => setCat(null)} />
			<ConfirmSheet visible={catDel !== null} title="Delete category" text={`Delete the expense category ${catDel ?? ""}? This cannot be undone. A category already used by expenses cannot be deleted; deactivate it instead.`} label="Delete" onClose={() => setCatDel(null)} onConfirm={removeCategory} />

			<Sheet visible={!!menu} title={menu ? `${menu.code} · ${menu.cat}` : ""} onClose={() => setMenu(null)}>
				{menu ? (
					<>
						<AppText color="muted">{money(menu.amount)} · {dfmt(menu.date)} · {modeLabel(menu.mode)}{menu.bank ? " - " + menu.bank : ""}</AppText>
						{menu.notes ? <AppText size="sm">{menu.notes}</AppText> : null}
						{change ? <PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => { const e = menu; setMenu(null); setForm(e); }} /> : null}
						{menu.voucher ? <PickRow title={"View voucher " + menu.voucher.no} leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { const e = menu; setMenu(null); openVoucher(e); }} /> : null}
						{change && !menu.voucher ? <PickRow title="Create voucher" leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { const e = menu; setMenu(null); setVoucherFor(e); }} /> : null}
						{change && !menu.voucher ? <PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => { const e = menu; setMenu(null); setDel(e); }} /> : null}
					</>
				) : null}
			</Sheet>
			<ReasonSheet
				visible={!!del}
				title="Delete expense"
				text="The expense leaves the lists and totals. It stays in the audit trail with the reason, who deleted it and when."
				label="Delete"
				onClose={() => setDel(null)}
				onConfirm={(reason) => { if (del) void expenseDeleteOnServer(del.id, reason); setDel(null); }}
			/>
		</>
	);
}
