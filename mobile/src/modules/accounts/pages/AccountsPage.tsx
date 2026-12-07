import { useEffect, useState } from "react";
import { api } from "@/common/api/client";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { Share, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { AppText } from "@/common/components/ui/AppText";
import { Banner } from "@/common/components/ui/Feedback";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { useTheme } from "@/common/theme/ThemeProvider";
import { Half, Kpi, KpiGrid, Row } from "@/common/components/ui/Rows";
import { TODAY, PAY_MODES } from "@/common/config/appConfig";
import { useInScope, useScope } from "@/common/hooks/useLookups";
import { dfmt, money, plural, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";

const monthStart = TODAY.slice(0, 8) + "01";
const modeLabel = (m: string) => PAY_MODES.find(([k]) => k === m)?.[1] ?? m;
const n = (v: unknown) => Number(v) || 0;

// What the server works out for the period (the same /account/overview and /account/day-wise the website shows), so the
// totals here never differ from the web.
interface Overview {
	total_payment_received?: number; total_refunded?: number; net_collected?: number; total_billing_amount?: number; invoices_count?: number;
	total_advance_collected?: number; balance_payment?: number;
	by_payment_mode?: { mode: string; received: number; refunded: number; net: number }[];
	branch_wise?: { branch_id: number | string; branch_name: string; invoices: number; billing: number; received: number; refunded?: number; advance: number; balance: number }[];
	reconciliation?: { billing: number; paid: number; outstanding: number; difference: number; invoices?: string[] };
}
interface DayCol { key: string; label: string; type?: string }
interface DayWise { columns: DayCol[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown> }

function useServer<T>(path: string, query: Record<string, string>, on: boolean) {
	// The answer is kept with the request it belongs to, so "loading" is simply "the answer is not for the current request".
	const key = JSON.stringify(query);
	const [tick, setTick] = useState(0);
	const [res, setRes] = useState<{ id: string; data: T | null; error: string } | null>(null);
	const id = key + "#" + tick;
	useEffect(() => {
		if (!on) return;
		let live = true;
		api.get(path, JSON.parse(key))
			.then((r) => { if (live) setRes({ id, data: (r.data ?? null) as T | null, error: "" }); })
			.catch((e) => { if (live) setRes({ id, data: null, error: e instanceof Error ? e.message : "Could not load" }); });
		return () => { live = false; };
	}, [on, path, key, id]);
	const fresh = res?.id === id;
	return { data: fresh ? res.data : null, loading: on && !fresh, error: fresh ? res.error : "", reload: () => setTick((t) => t + 1) };
}

// Collections, billing and the day-wise account summary, worked out from the bookings, sales and deposits in view.
export default function AccountsPage() {
	const scope = useScope();
	const { colors } = useTheme();
	const inBranch = useInScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("overview");
	const swipe = useTabSwipe(["overview", "day"], tab, setTab);
	const [from, setFrom] = useState(monthStart);
	const [to, setTo] = useState(TODAY);
	const [branch, setBranch] = useState("");

	const inView = branches.filter((b) => inBranch(b.id));
	// The branch worked in: the one picked in the app's branch switcher (or the login's own), else the dropdown below.
	const activeBranch = scope.all ? branch : scope.branchId;
	const query = { from, to, ...(activeBranch ? { branch_id: activeBranch } : {}) };
	const overview = useServer<Overview>("/account/overview", query, tab === "overview");
	const dayWise = useServer<DayWise>("/account/day-wise", { ...query, limit: "0" }, tab === "day");
	const ov = overview.data;
	// The summary lists only the branch chosen (or the one this login is bound to), whatever the server sends back.
	const onlyBranch = activeBranch;
	const branchRows = (ov?.branch_wise ?? []).filter((b) => !onlyBranch || String(b.branch_id) === onlyBranch);

	// The quick range that matches the dates chosen, if one does.
	const changed = from !== monthStart || to !== TODAY || !!branch;
	const r = ov?.reconciliation;
	const agree = !r || Math.abs(n(r.difference)) < 0.01;
	const dw = dayWise.data;
	// Same rule as the website: a text value (like "Total" in the totals row) is shown as text whatever the column type is.
	const fmtCell = (c: DayCol, v: unknown) => {
		if (v == null || v === "") return "-";
		if (typeof v === "string" && !/^\d{4}-\d{2}-\d{2}/.test(v) && (c.type === "date" || isNaN(Number(v)))) return v;
		return c.type === "money" ? money(n(v)) : c.type === "date" ? dfmt(String(v).slice(0, 10)) : String(v);
	};

	const share = async () => {
		if (!dw) return;
		const cell = (v: unknown) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
		const head = dw.columns.map((c) => cell(titleCase(c.label))).join(",");
		const lines = dw.rows.map((row) => dw.columns.map((c) => cell(row[c.key])).join(","));
		const total = dw.totals ? dw.columns.map((c, i) => cell(c.key in dw.totals! ? dw.totals![c.key] : i === 0 ? "Total" : "")).join(",") : "";
		try {
			await Share.share({ title: `Day-wise account ${from} to ${to}`, message: [`Day-wise account, ${from} to ${to}`, head, ...lines, ...(total ? [total] : [])].join("\n") });
		} catch {
			toast("Sharing is not available");
		}
	};

	const dash = (v: unknown, f: (x: number) => string | number = money) => (overview.loading || v === undefined || v === null ? "..." : f(n(v)));
	const kpis: [string, string | number, "success" | "warning" | undefined, string][] = [
		["Payment received (gross)", dash(ov?.total_payment_received), "success", "Everything received, before refunds"],
		["Refunded / returned", dash(ov?.total_refunded), undefined, "Refunds and deposit settlements"],
		["Net cash collected", dash(ov?.net_collected), "success", "Received less refunded, with sales and deposits"],
		["Total billing", dash(ov?.total_billing_amount), undefined, "Invoices dated in the period"],
		["Invoices generated", dash(ov?.invoices_count, String), undefined, "Cancelled and replaced are left out"],
		["Advance collected", dash(ov?.total_advance_collected), undefined, "Taken when the booking was made"],
		["Outstanding balance", dash(ov?.balance_payment), n(ov?.balance_payment) ? "warning" : undefined, "Unpaid on those invoices"]
	];
	const failed = (msg: string, retry: () => void) => <Banner color="warning" title="Could not load the figures" text={msg} action={<View style={{ marginTop: 8 }}><Button label="Retry" size="sm" variant="ghost" onPress={retry} /></View>} />;

	return (
		<Screen swipe={swipe} title="Accounts" right={<ExportAction path="/account/day-wise" name={`day-wise-account-${from}-${to}`} title="Download day-wise account" query={exportQuery({ from, to, branch_id: activeBranch })} />}>
			<Card collapsible title="Period">
				<View style={{ gap: 12 }}>
					<Row>
						<View style={{ flex: 1 }}><DateField label="From" max={to} value={from} onChange={setFrom} /></View>
						<View style={{ flex: 1 }}><DateField label="To" min={from} max={TODAY} value={to} onChange={setTo} /></View>
					</Row>
					{scope.all ? <SelectField label="Branch" value={branch} onChange={setBranch} options={inView.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
					{changed ? <Button label="Reset to this month" variant="ghost" size="sm" onPress={() => { setFrom(monthStart); setTo(TODAY); setBranch(""); }} /> : null}
				</View>
			</Card>
			<View style={{ height: 12 }} />
			<Segmented value={tab} onChange={setTab} options={[["overview", "Overview"], ["day", "Day-wise billing"]]} />

			{tab === "overview" ? (
				<>
					<View style={{ height: 12 }} />
					{overview.error ? failed(overview.error, overview.reload) : null}
					<KpiGrid>{kpis.map(([l, v, c, h]) => <Half key={l}><Kpi label={l} value={v} color={c} hint={h} /></Half>)}</KpiGrid>

					<Card collapsible title="By payment mode">
						{ov?.by_payment_mode?.length ? ov.by_payment_mode.map((m, i, all) => (
							<View key={m.mode} style={{ paddingVertical: 12, gap: 4, borderBottomWidth: i === all.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
								<Row between><AppText color="muted">{modeLabel(m.mode)}</AppText><AppText weight="semibold">{money(n(m.net))}</AppText></Row>
								<AppText size="sm" color="muted">Received {money(n(m.received))} · Refunded {money(n(m.refunded))}</AppText>
							</View>
						)) : <AppText color="muted">{overview.loading ? "Loading..." : "No payments in this period."}</AppText>}
					</Card>

					<Card collapsible title="Branch-wise summary">
						{branchRows.length ? branchRows.map((b, i, all) => (
							<View key={String(b.branch_id)} style={{ paddingVertical: 10, borderBottomWidth: i === all.length - 1 ? 0 : 1, borderBottomColor: "transparent", gap: 2 }}>
								<Row between><AppText weight="bold">{b.branch_name}</AppText><AppText weight="bold">{money(n(b.billing))}</AppText></Row>
								<AppText size="sm" color="muted">{plural(n(b.invoices), "invoice")} billed · Advance {money(n(b.advance))}</AppText>
								<AppText size="sm" color="muted">Received {money(n(b.received))} · Refunded {money(n(b.refunded))} · Outstanding {money(n(b.balance))}</AppText>
							</View>
						)) : <AppText color="muted">{overview.loading ? "Loading..." : "No branch data."}</AppText>}
					</Card>

					{r && !overview.loading ? <Card collapsible title="Reconciliation">
						<View style={{ gap: 8 }}>
							<KvList rows={[["Billing", money(n(r.billing))], ["Paid on these invoices", money(n(r.paid))], ["Outstanding", money(n(r.outstanding)), true]]} />
							{agree ? (
								<AppText size="sm" color="muted">Billing, payments and outstanding balance agree for this period.</AppText>
							) : (
								<Banner color="warning" title={"Off by " + money(Math.abs(n(r.difference)))} text={(n(r.difference) < 0 ? "More has been paid than the invoices total" : "Less is recorded as paid and outstanding than the invoices total") + "." + ((r.invoices ?? []).length ? " Check " + (r.invoices ?? []).join(", ") + "." : "")} />
							)}
						</View>
					</Card> : null}
				</>
			) : (
				<>
					<View style={{ height: 12 }} />
					{dayWise.error ? failed(dayWise.error, dayWise.reload) : dayWise.loading && !dw ? <AppText color="muted">Loading...</AppText> : dw && dw.rows.length ? (
						<>
							{dw.rows.map((row, i) => (
								<Card key={i} style={{ marginTop: 0, marginBottom: 12, gap: 2 }}>
									<AppText weight="bold">{fmtCell(dw.columns[0], row[dw.columns[0].key])}</AppText>
									{dw.columns.slice(1).map((c) => <Row key={c.key} between><AppText size="sm" color="muted">{titleCase(c.label)}</AppText><AppText size="sm">{fmtCell(c, row[c.key])}</AppText></Row>)}
								</Card>
							))}
							{dw.totals ? (
								<Card style={{ marginTop: 0 }} title="Total for the period">
									<KvList rows={dw.columns.filter((c) => c.key in dw.totals!).map((c, i, all): [string, string, boolean?] => [titleCase(c.label), fmtCell(c, dw.totals![c.key]), i === all.length - 1 ? true : undefined])} />
									<AppText size="xs" color="muted" style={{ marginTop: 6 }}>Billing and outstanding leave out cancelled and replaced invoices.</AppText>
								</Card>
							) : null}
							<View style={{ marginTop: 12 }}><Button label="Share day-wise summary" icon="download" variant="ghost" block onPress={share} /></View>
						</>
					) : <Empty text="Nothing billed or received in this period" />}
				</>
			)}
		</Screen>
	);
}
