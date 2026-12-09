import { useState } from "react";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { transferFilters } from "@/common/utils/exportFilters";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { ConfirmSheet, ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, ListItem, Third } from "@/common/components/ui/Rows";
import { SearchFilter } from "@/common/components/ui/FindList";
import { Sheet } from "@/common/components/ui/Sheet";
import { AppText } from "@/common/components/ui/AppText";
import { useCan, useInScope, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { NO_TRANSFER_FILTERS, TransferFilterSheet, transferFiltersCount, type TransferFilters } from "../components/TransferFilterSheet";
import { TransferFormSheet } from "../components/TransferFormSheet";
import { transferCancelOnServer, transferReturnOnServer, transferUnitsOnServer } from "@/common/api/writes";
import { outstanding, type Transfer } from "../types/transfer.types";
import { DUE_SOON_DAYS, DUE_TODAY, OVERDUE, isDueToday, isOverdue, matchesStatus, summaryOf } from "../utils/transferUi";

export default function TransfersPage() {
	const inBranch = useInScope();
	const scope = useScope();
	const can = useCan();
	const canChange = can("Stock transfer", "change");
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("garments");
	const swipe = useTabSwipe(["garments", "products"], tab, setTab);
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<TransferFilters>(NO_TRANSFER_FILTERS);
	const [filterOpen, setFilterOpen] = useState(false);
	// Arriving from the dashboard with ?open=<id> shows that transfer's details straight away.
	const { open: openParam } = useLocalSearchParams<{ open?: string }>();
	const [openId, setOpenId] = useState(typeof openParam === "string" ? openParam : "");
	// A new ?open= link opens that transfer (state set while rendering, as React advises, instead of in an effect).
	const [seenParam, setSeenParam] = useState(openParam);
	if (seenParam !== openParam) { setSeenParam(openParam); if (typeof openParam === "string" && openParam) setOpenId(openParam); }
	const [form, setForm] = useState(false);
	const [returning, setReturning] = useState<Transfer | null>(null);
	const [unitsFor, setUnitsFor] = useState<Transfer | null>(null);
	const [units, setUnits] = useState("");
	const [cancelling, setCancelling] = useState<Transfer | null>(null);

	// A transfer dated for a day that has come starts when the page is opened.
	useOnOpen(!!unitsFor, () => { setUnits(unitsFor ? String(outstanding(unitsFor)) : ""); });

	const kind = tab === "garments" ? "garment" : "product";
	const idOfName = (name: string) => branches.find((b) => b.name === name)?.id;
	// A transfer shows to a branch on either end of it.
	const visible = transfers.filter((t) => inBranch(idOfName(t.from)) || inBranch(idOfName(t.to)));
	// Every filter except the status (and the tab): the cards count within this, so they follow the search, type, branch and dates
	// that narrow the list. The status is left out so a card that is also a status filter never drops to 0 once it is selected.
	const narrowed = visible.filter((t) =>
		(!q || (t.name + t.code).toLowerCase().includes(q.trim().toLowerCase()))
		&& (!filters.type || t.type === filters.type)
		&& (!filters.branch || idOfName(t.from) === filters.branch || idOfName(t.to) === filters.branch)
		&& (!filters.from || t.date >= filters.from)
		&& (!filters.to || t.date <= filters.to));
	const summary = summaryOf(narrowed);
	const inTab = narrowed.filter((t) => t.kind === kind);
	const rows = inTab.filter((t) => matchesStatus(t, filters.status));
	// Counts for the quick chips follow the tab in view, so a chip never promises rows the list will not show.
	const tabSummary = summaryOf(inTab);
	const quick = filters.status === DUE_TODAY || filters.status === OVERDUE ? filters.status : "";
	// Tapping the active one clears it; tapping the other switches to it. Other status choices are replaced.
	const setQuick = (k: string) => setFilters((f) => ({ ...f, status: f.status === k ? "" : k }));
	const open = transfers.find((t) => t.id === openId);
	const filterCount = transferFiltersCount(filters);

	const statusPill = (t: Transfer) => (isOverdue(t) ? <Pill label="Overdue" color="statusOverdue" /> : isDueToday(t) ? <Pill label="Due today" color="warning" /> : <Badge status={t.status} />);
	// What a transfer can still do: a temporary one that is out can be returned; any that is not cancelled can be cancelled.
	const canReturn = (t: Transfer) => t.type === "temporary" && t.status === "active";
	const canCancel = (t: Transfer) => t.status !== "cancelled";

	return (
		<>
			<Screen swipe={swipe}
				title="Stock transfers"
				right={<ExportAction path={tab === "garments" ? "/transfer" : "/product-transfer"} name={tab === "garments" ? "stock-transfers" : "product-transfers"} title="Download transfers" query={exportQuery({ search: q.trim(), transfer_type: filters.type, status: filters.status === DUE_TODAY || filters.status === OVERDUE ? "" : filters.status, overdue: filters.status === OVERDUE, branch_id: filters.branch, from: filters.from, to: filters.to, filters: transferFilters({ search: q.trim(), type: filters.type, status: filters.status === DUE_TODAY || filters.status === OVERDUE ? "" : filters.status, branch: branches.find((b) => b.id === filters.branch)?.name, overdueOnly: filters.status === OVERDUE, from: filters.from, to: filters.to }) })} />}
				fab={canChange ? { label: "New transfer", onPress: () => setForm(true) } : undefined}
				list={{
					data: rows,
					joined: true,
					keyOf: (t) => t.id,
					render: (t) => (
						<ListItem
							title={t.name}
							subtitle={t.code + (t.kind === "product" ? (t.type === "temporary" && t.status !== "returned" ? " · " + outstanding(t) + " of " + t.qty + " units out" : " · " + t.qty + " units") : "")}
							lines={[
								`${t.from} → ${t.to}`,
								`${titleCase(t.type)} · ${t.status === "scheduled" ? "Scheduled " : ""}${dfmt(t.date)}${t.type === "temporary" ? " · Back " + (t.returned ? "on " + dfmt(t.returned) : t.expected ? dfmt(t.expected) : "-") : ""}`
							]}
							right={statusPill(t)}
							onPress={() => setOpenId(t.id)}
						/>
					),
					empty: <Empty text={filterCount || q ? "No transfers match these filters" : "No transfers found"} />
				}}
			>
				<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["products", "Products"]]} />
				<KpiGrid>
					<Third><Kpi compact label="Garments on loan" value={summary.garmentsOnLoan} /></Third>
					<Third><Kpi compact label="Units on loan" value={summary.unitsOnLoan} /></Third>
					<Third><Kpi compact label="Overdue" value={tabSummary.overdue} color={tabSummary.overdue ? "danger" : undefined} onPress={() => setQuick(OVERDUE)} /></Third>
					<Half><Kpi compact label="Due today" value={tabSummary.dueToday} color={tabSummary.dueToday ? "warning" : undefined} onPress={() => setQuick(DUE_TODAY)} /></Half>
					<Half><Kpi compact label={`Due in ${DUE_SOON_DAYS} days`} value={tabSummary.dueSoon} color="warning" /></Half>
				</KpiGrid>
				<View style={{ height: 12 }} />
				<SearchFilter value={q} onChange={setQ} placeholder={tab === "garments" ? "Garment name or barcode" : "Product name or SKU"} onFilter={() => setFilterOpen(true)} active={filterCount > 0} />
			</Screen>

			<Sheet visible={!!open} title={open?.name ?? ""} onClose={() => setOpenId("")}>
				{open ? (
					<>
						<Kv label={open.kind === "garment" ? "Barcode" : "SKU"} value={open.code} />
						<Kv label="From" value={open.from} />
						<Kv label="To" value={open.to} />
						{open.kind === "product" ? <Kv label="Units" value={open.type === "temporary" ? outstanding(open) + " of " + open.qty + " still out" : String(open.qty)} /> : null}
						<Kv label="Type" value={titleCase(open.type)} />
						<Kv label={open.status === "scheduled" ? "Moves on" : "Transferred"} value={dfmt(open.date)} />
						{open.type === "temporary" ? <Kv label="Expected return" value={open.expected ? dfmt(open.expected) : "-"} /> : null}
						{open.type === "temporary" ? <Kv label="Returned" value={open.returned ? dfmt(open.returned) : "-"} /> : null}
						<Kv label="Note" value={open.note || "-"} />
						<Kv label="Created by" value={open.by || "-"} />
						<Kv label="Status" value={statusPill(open)} last />
						{canChange && canReturn(open) ? <Button label={open.kind === "garment" ? "Mark returned" : "Return units"} block onPress={() => { const t = open; setOpenId(""); if (t.kind === "garment") setReturning(t); else setUnitsFor(t); }} /> : null}
						{canChange && canCancel(open) ? <Button label="Cancel transfer" variant="danger" block onPress={() => { setCancelling(open); setOpenId(""); }} /> : null}
					</>
				) : null}
			</Sheet>

			<ConfirmSheet
				visible={!!returning}
				title="Mark returned"
				text={returning ? `Move ${returning.name} back to ${returning.from}?` : ""}
				label="Mark returned"
				danger={false}
				onClose={() => setReturning(null)}
				onConfirm={() => {
					if (!returning) return;
					const id = returning.id;
					setReturning(null);
					void transferReturnOnServer(id);
				}}
			/>

			<Sheet
				visible={!!unitsFor}
				title="Return units"
				onClose={() => setUnitsFor(null)}
				footer={<Button label="Return" block onPress={() => {
					if (!unitsFor) return;
					const n = Number(units);
					if (!Number.isInteger(n) || n < 1 || n > outstanding(unitsFor)) return toast("Enter a whole number between 1 and " + outstanding(unitsFor));
					const id = unitsFor.id;
					setUnitsFor(null);
					void transferUnitsOnServer(id, n);
				}} />}
			>
				{unitsFor ? (
					<>
						<AppText color="muted">Move units of {unitsFor.name} back from {unitsFor.to} to {unitsFor.from}.</AppText>
						<TextField label="Units to return" keyboard="number-pad" value={units} onChange={(v) => setUnits(v.replace(/\D/g, ""))} hint={outstanding(unitsFor) + " still out. You can return some now and the rest later."} />
					</>
				) : null}
			</Sheet>

			<ReasonSheet
				visible={!!cancelling}
				title="Cancel transfer"
				text={cancelling ? (cancelling.status === "returned" ? `Cancel this transfer made by mistake? ${cancelling.name} is already back in ${cancelling.from}, so nothing moves; the transfer stays in the list as cancelled.` : cancelling.status === "scheduled" ? `Cancel this scheduled transfer? ${cancelling.name} has not moved yet; the transfer stays in the list as cancelled.` : cancelling.kind === "product" ? `Cancel this transfer made by mistake? ${outstanding(cancelling)} unit(s) of ${cancelling.name} still out go back to ${cancelling.from}. The transfer stays in the list as cancelled.` : `Cancel this transfer made by mistake? ${cancelling.name} goes back to ${cancelling.from} and the transfer stays in the list as cancelled.`) : ""}
				label="Cancel transfer"
				onClose={() => setCancelling(null)}
				onConfirm={(reason) => {
					if (!cancelling) return;
					const id = cancelling.id;
					setCancelling(null);
					void transferCancelOnServer(id, reason);
				}}
			/>

			<TransferFormSheet visible={form} kind={kind} onClose={() => setForm(false)} />
			<TransferFilterSheet visible={filterOpen} value={filters} branches={scope.all ? branches.map((b) => [b.id, b.name] as [string, string]) : []} onClose={() => setFilterOpen(false)} onApply={setFilters} />
		</>
	);
}
