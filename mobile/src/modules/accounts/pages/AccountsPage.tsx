import { useMemo, useState } from "react";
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
import { useBookings, useInScope, useScope } from "@/common/hooks/useLookups";
import { dfmt, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { accountSummary } from "../utils/accounts";

const monthStart = TODAY.slice(0, 8) + "01";
const modeLabel = (m: string) => PAY_MODES.find(([k]) => k === m)?.[1] ?? m;

// Collections, billing and the day-wise account summary, worked out from the bookings, sales and deposits in view.
export default function AccountsPage() {
	const scope = useScope();
	const { colors } = useTheme();
	const inBranch = useInScope();
	const bookings = useBookings();
	const allSales = useAppSelector((s) => s.sales.sales);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("overview");
	const swipe = useTabSwipe(["overview", "day"], tab, setTab);
	const [from, setFrom] = useState(monthStart);
	const [to, setTo] = useState(TODAY);
	const [branch, setBranch] = useState("");

	const sales = useMemo(() => allSales.filter((x) => inBranch(x.branch)), [allSales, inBranch]);
	const inView = useMemo(() => branches.filter((b) => inBranch(b.id)), [branches, inBranch]);
	const sum = useMemo(() => accountSummary(bookings, sales, inView, { from, to, branch }), [bookings, sales, inView, from, to, branch]);

	// The quick range that matches the dates chosen, if one does.
	const changed = from !== monthStart || to !== TODAY || !!branch;
	const r = sum.recon;
	const agree = Math.abs(r.difference) < 0.01;

	const share = async () => {
		const head = "Date,Invoices,Billing,Received,Refunded,Outstanding";
		const lines = sum.days.map((d) => [d.day, d.invoices, d.billing, d.received, d.refunded, d.outstanding].join(","));
		const total = ["Total", sum.invoices, sum.billing, sum.received, sum.refunded, sum.outstanding].join(",");
		try {
			await Share.share({ title: `Day-wise account ${from} to ${to}`, message: [`Day-wise account, ${from} to ${to}`, head, ...lines, total].join("\n") });
		} catch {
			toast("Sharing is not available");
		}
	};

	const kpis: [string, string | number, "success" | "warning" | undefined, string][] = [
		["Payment received (gross)", money(sum.received), "success", "Everything received, before refunds"],
		["Refunded / returned", money(sum.refunded), undefined, "Refunds and deposit settlements"],
		["Net cash collected", money(sum.net), "success", "Received less refunded, with sales and deposits"],
		["Total billing", money(sum.billing), undefined, "Invoices dated in the period"],
		["Invoices generated", sum.invoices, undefined, "Cancelled and replaced are left out"],
		["Advance collected", money(sum.advance), undefined, "Taken when the booking was made"],
		["Outstanding balance", money(sum.outstanding), sum.outstanding ? "warning" : undefined, "Unpaid on those invoices"]
	];

	return (
		<Screen swipe={swipe} title="Accounts" right={<ExportAction path="/account/day-wise" name={`day-wise-account-${from}-${to}`} title="Download day-wise account" query={exportQuery({ from, to, branch_id: branch })} />}>
			<Card title="Period">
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
					<KpiGrid>{kpis.map(([l, v, c, h]) => <Half key={l}><Kpi label={l} value={v} color={c} hint={h} /></Half>)}</KpiGrid>

					<Card title="By payment mode">
						{sum.byMode.length ? sum.byMode.map((m, i) => (
							<View key={m.mode} style={{ paddingVertical: 12, gap: 4, borderBottomWidth: i === sum.byMode.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
								<Row between><AppText color="muted">{modeLabel(m.mode)}</AppText><AppText weight="semibold">{money(m.net)}</AppText></Row>
								<AppText size="sm" color="muted">Received {money(m.received)} · Refunded {money(m.refunded)}</AppText>
							</View>
						)) : <AppText color="muted">No payments in this period.</AppText>}
					</Card>

					<Card title="Branch-wise summary">
						{sum.byBranch.length ? sum.byBranch.map((b, i) => (
							<View key={b.id} style={{ paddingVertical: 10, borderBottomWidth: i === sum.byBranch.length - 1 ? 0 : 1, borderBottomColor: "transparent", gap: 2 }}>
								<Row between><AppText weight="bold">{b.name}</AppText><AppText weight="bold">{money(b.billing)}</AppText></Row>
								<AppText size="sm" color="muted">{plural(b.invoices, "invoice")} billed · Advance {money(b.advance)}</AppText>
								<AppText size="sm" color="muted">Received {money(b.received)} · Refunded {money(b.refunded)} · Outstanding {money(b.outstanding)}</AppText>
							</View>
						)) : <AppText color="muted">No branch data.</AppText>}
					</Card>

					<Card title="Reconciliation">
						<View style={{ gap: 8 }}>
							<KvList rows={[["Billing", money(r.billing)], ["Paid on these invoices", money(r.paid)], ["Outstanding", money(r.outstanding), true]]} />
							{agree ? (
								<AppText size="sm" color="muted">Billing, payments and outstanding balance agree for this period.</AppText>
							) : (
								<Banner color="warning" title={"Off by " + money(Math.abs(r.difference))} text={(r.difference < 0 ? "More has been paid than the invoices total" : "Less is recorded as paid and outstanding than the invoices total") + "." + (r.invoices.length ? " Check " + r.invoices.join(", ") + "." : "")} />
							)}
						</View>
					</Card>
				</>
			) : (
				<>
					<View style={{ height: 12 }} />
					{sum.days.length ? (
						<>
							{sum.days.map((d) => (
								<Card key={d.day} style={{ marginTop: 0, marginBottom: 12, gap: 2 }}>
									<Row between><AppText weight="bold">{dfmt(d.day)}</AppText><AppText weight="bold">{money(d.billing)}</AppText></Row>
									<AppText size="sm" color="muted">{plural(d.invoices, "invoice")} · Outstanding {money(d.outstanding)}</AppText>
									<AppText size="sm" color="muted">Received {money(d.received)}{d.refunded ? " · Refunded " + money(d.refunded) : ""}</AppText>
								</Card>
							))}
							<Card style={{ marginTop: 0 }} title="Total for the period">
								<KvList rows={[["Invoices", String(sum.invoices)], ["Billing", money(sum.billing)], ["Received", money(sum.received)], ["Refunded", money(sum.refunded)], ["Outstanding", money(sum.outstanding), true]]} />
								<AppText size="xs" color="muted" style={{ marginTop: 6 }}>Billing and outstanding leave out cancelled and replaced invoices.</AppText>
							</Card>
							<View style={{ marginTop: 12 }}><Button label="Share day-wise summary" icon="download" variant="ghost" block onPress={share} /></View>
						</>
					) : <Empty text="Nothing billed or received in this period" />}
				</>
			)}
		</Screen>
	);
}
