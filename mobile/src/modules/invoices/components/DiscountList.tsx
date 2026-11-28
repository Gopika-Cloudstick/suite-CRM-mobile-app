import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Flex, Row, Stack } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { DISCOUNT_REASONS } from "@/common/config/appConfig";
import { useDiscountRights, useInScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useTheme } from "@/common/theme/ThemeProvider";
import { discountPct, round2 } from "@/common/utils/discount";
import { dfmt, money, nowStamp } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { discountApplied } from "@/modules/bookings/store/bookingSlice";
import { balOf } from "@/modules/bookings/utils/bookingMath";
import { decide } from "../store/discountSlice";
import type { DiscountRequest } from "../types/discount.types";
import { askedOn } from "../utils/discountReport";

const reasonLabel = (key: string) => DISCOUNT_REASONS.find((r) => r[0] === key)?.[1] ?? "";
const stamp = (s: string) => dfmt(s.slice(0, 10)) + (s.length > 10 ? " " + s.slice(11) : "");

interface Filters {
	staff: string;
	from: string;
	to: string;
}

const blank: Filters = { staff: "", from: "", to: "" };

function FiltersSheet({ visible, onClose, value, onApply }: { visible: boolean; onClose: () => void; value: Filters; onApply: (f: Filters) => void }) {
	const staff = useAppSelector((s) => s.staff.staff);
	const requests = useAppSelector((s) => s.discounts.requests);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	const names = [...new Set([...staff.map((x) => x.name), ...requests.map((d) => d.by)])].sort((a, b) => a.localeCompare(b));
	return (
		<Sheet
			visible={visible}
			title="Filter requests"
			onClose={onClose}
			footer={
				<Row>
					<Flex><Button label="Clear" variant="ghost" block onPress={() => { onApply(blank); onClose(); }} /></Flex>
					<Flex><Button label="Apply" block onPress={() => { onApply(f); onClose(); }} /></Flex>
				</Row>
			}
		>
			<SelectField label="Staff" value={f.staff} onChange={(v) => setF({ ...f, staff: v })} options={names.map((n) => [n, n])} placeholder="All staff" />
			<DateField label="From" max={f.to || undefined} value={f.from} onChange={(v) => setF({ ...f, from: v })} />
			<DateField label="To" min={f.from || undefined} value={f.to} onChange={(v) => setF({ ...f, to: v })} />
		</Sheet>
	);
}

export function DiscountList() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const requests = useAppSelector((s) => s.discounts.requests);
	const bookings = useAppSelector((s) => s.bookings.bookings);
	const tax = useAppSelector((s) => s.settings.tax);
	const advance = useAppSelector((s) => s.settings.advance);
	const maxPct = useAppSelector((s) => s.settings.maxDiscountPct);
	const { canApprove, user } = useDiscountRights();
	const [tab, setTab] = useState("pending");
	const [q, setQ] = useState("");
	const [f, setF] = useState<Filters>(blank);
	const [filter, setFilter] = useState(false);
	const [act, setAct] = useState<{ d: DiscountRequest; kind: "approve" | "reject" } | null>(null);
	const [note, setNote] = useState("");
	useOnOpen(!!act, () => { setNote(""); });
	const inBranch = useInScope();

	// A request belongs to the branch of the invoice it is for.
	const mine = requests.filter((d) => inBranch(bookings.find((x) => x.invoice?.no === d.invoice)?.branch));
	const needle = q.trim().toLowerCase();
	const base = mine.filter((d) => (!needle || (d.invoice + " " + d.cust).toLowerCase().includes(needle)) && (!f.staff || d.by === f.staff) && (!f.from || askedOn(d) >= f.from) && (!f.to || askedOn(d) <= f.to));
	const rows = base.filter((d) => tab === "all" || d.status === tab).slice().sort((a, b) => b.at.localeCompare(a.at));
	const count = (s: string) => base.filter((d) => s === "all" || d.status === s).length;
	const fCount = Object.values(f).filter(Boolean).length;

	// Deciding is for a manager or admin, never on one's own request.
	const start = (d: DiscountRequest, kind: "approve" | "reject") => {
		if (!canApprove) return toast("Only a branch manager or admin can decide discount requests");
		if (d.by === user) return toast("You cannot decide your own request");
		setAct({ d, kind });
	};

	const approve = () => {
		if (!act) return;
		const { d } = act;
		const b = bookings.find((x) => x.invoice?.no === d.invoice);
		if (!b?.invoice) return toast("The invoice " + d.invoice + " was not found");
		if (b.invoice.status !== "active") return toast("The invoice is no longer active, so the discount cannot be applied");
		// Approval changes the invoice: the discount comes off, tax is worked out again, and the total drops.
		if (maxPct < 100 && discountPct(b.invoice.sub, (b.invoice.discount + d.amount)) > maxPct + 0.0001) return toast("Approving this would take the discounts on the invoice above the maximum of " + maxPct + "%");
		const reduction = round2(d.amount * (1 + tax / 100));
		if (reduction > balOf(b) + 0.005) return toast("The discount is more than the balance now due (" + money(balOf(b)) + "), so it cannot be applied");
		dispatch(discountApplied({ id: b.id, amount: d.amount, taxPct: tax, advancePct: advance, by: user }));
		dispatch(decide({ id: d.id, status: "approved", by: user, on: nowStamp(), note: note.trim() || undefined }));
		setAct(null);
		toast("Discount approved and applied to " + d.invoice);
	};

	const open = (d: DiscountRequest) => {
		const b = bookings.find((x) => x.invoice?.no === d.invoice);
		if (b) router.push({ pathname: "/invoice/[id]", params: { id: b.id } });
		else toast("The invoice " + d.invoice + " was not found");
	};

	return (
		<>
			<View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
				<SearchBox flat value={q} onChangeText={setQ} placeholder="Search invoice or customer" />
				<Button icon="filter" variant={fCount ? "solid" : "ghost"} square accessibilityLabel={fCount ? `Filters (${fCount})` : "Filters"} onPress={() => setFilter(true)} />
			</View>
			<ChipRow bleed={false} value={tab} onChange={setTab} options={[["all", "All", count("all")], ["pending", "Pending", count("pending")], ["approved", "Approved", count("approved")], ["rejected", "Rejected", count("rejected")]]} />
			<Stack>
				{rows.length ? rows.map((d) => (
					<Card key={d.id} style={{ marginTop: 0, gap: 8 }}>
						<Row between>
							<View style={{ flex: 1 }}>
								<Pressable onPress={() => open(d)} accessibilityRole="link" hitSlop={8}><AppText weight="bold" style={{ color: colors.primary }}>{d.invoice}</AppText></Pressable>
								<AppText size="sm" color="muted">{d.cust}</AppText>
							</View>
							<Badge status={d.status} />
						</Row>
						<View>
							<AppText weight="bold">{d.pct}%{d.type === "amount" ? <AppText size="sm" color="muted"> fixed amount</AppText> : null}</AppText>
							<AppText size="sm" color="muted">{d.status === "approved" ? money(d.amount) : d.status === "pending" ? money(d.amount) + " asked" : "Not applied"}</AppText>
						</View>
						<View>
							{d.category ? <AppText size="sm" weight="bold">{reasonLabel(d.category)}</AppText> : null}
							{d.reason ? <AppText size="sm">{d.reason}</AppText> : null}
							{d.careOf ? <AppText size="sm" color="muted">Care of {d.careOf}</AppText> : null}
						</View>
						<View>
							<AppText size="sm">Requested by {d.by}{d.role ? " – " + d.role : ""}</AppText>
							<AppText size="sm" color="muted">{stamp(d.at)} | limit {d.limit}%</AppText>
						</View>
						{d.status !== "pending" ? (
							<View>
								<AppText size="sm" color="muted">{d.decidedBy || "-"}{d.decidedOn ? " | " + stamp(d.decidedOn) : ""}</AppText>
								{d.note ? <AppText size="sm" color="muted">{d.note}</AppText> : null}
							</View>
						) : null}
						{d.status === "pending" && canApprove ? (
							<Row>
								<Button label="Reject" variant="danger" size="sm" flex={1} onPress={() => start(d, "reject")} />
								<Button label="Approve" size="sm" flex={1} onPress={() => start(d, "approve")} />
							</Row>
						) : null}
					</Card>
				)) : <Empty text="No discounts found" />}
			</Stack>
			<FiltersSheet visible={filter} onClose={() => setFilter(false)} value={f} onApply={setF} />
			<Sheet footer={<Button label="Approve and apply" block onPress={approve} />} visible={act?.kind === "approve"} title="Approve discount" onClose={() => setAct(null)}>
				<AppText color="muted">{act ? `${act.d.pct}% (${money(act.d.amount)}) on ${act.d.invoice} requested by ${act.d.by}. The invoice total goes down once you approve.` : ""}</AppText>
				<TextField label="Note (optional)" multiline value={note} onChange={setNote} />
			</Sheet>
			<ReasonSheet
				visible={act?.kind === "reject"}
				title="Reject discount"
				text={act ? `Tell ${act.d.by} why the ${act.d.pct}% discount on ${act.d.invoice} is not approved.` : ""}
				label="Reject discount"
				onClose={() => setAct(null)}
				onConfirm={(reason) => {
					if (!act) return;
					dispatch(decide({ id: act.d.id, status: "rejected", by: user, on: nowStamp(), note: reason }));
					setAct(null);
					toast("Discount rejected");
				}}
			/>
		</>
	);
}
