import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { TextField } from "@/common/components/ui/Fields";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Row, Stack } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useDiscountRights, useInScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { round2 } from "@/common/utils/discount";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { discountApplied } from "@/modules/bookings/store/bookingSlice";
import { balOf } from "@/modules/bookings/utils/bookingMath";
import { decide } from "../store/discountSlice";
import type { DiscountRequest } from "../types/discount.types";

export function DiscountList() {
	const dispatch = useAppDispatch();
	const requests = useAppSelector((s) => s.discounts.requests);
	const bookings = useAppSelector((s) => s.bookings.bookings);
	const tax = useAppSelector((s) => s.settings.tax);
	const advance = useAppSelector((s) => s.settings.advance);
	const { canApprove, user } = useDiscountRights();
	const [tab, setTab] = useState("pending");
	const [act, setAct] = useState<{ d: DiscountRequest; kind: "approve" | "reject" } | null>(null);
	const [note, setNote] = useState("");
	useOnOpen(!!act, () => { setNote(""); });
	const inBranch = useInScope();
	// A request belongs to the branch of the invoice it is for.
	const rows = requests.filter((d) => d.status === tab && inBranch(bookings.find((x) => x.invoice?.no === d.invoice)?.branch));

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
		const reduction = round2(d.amount * (1 + tax / 100));
		if (reduction > balOf(b) + 0.005) return toast("The discount is more than the balance now due (" + money(balOf(b)) + "), so it cannot be applied");
		dispatch(discountApplied({ id: b.id, amount: d.amount, taxPct: tax, advancePct: advance, by: user }));
		dispatch(decide({ id: d.id, status: "approved", by: user, on: TODAY, note: note.trim() || undefined }));
		setAct(null);
		toast("Discount approved and applied to " + d.invoice);
	};

	return (
		<>
			<ChipRow bleed={false} value={tab} onChange={setTab} options={[["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]]} />
			<Stack>
				{rows.length ? rows.map((d) => (
					<Card key={d.id} style={{ marginTop: 0, gap: 8 }}>
						<Row between><AppText weight="bold" style={{ flex: 1 }}>{d.invoice} · {d.cust}</AppText><Badge status={d.status} /></Row>
						<Row between><AppText size="sm">{d.pct}% · {money(d.amount)}</AppText><AppText size="sm" color="muted">Asked by {d.by}</AppText></Row>
						<AppText size="sm" color="muted">{d.reason}</AppText>
						{d.status !== "pending" && (d.decidedBy || d.note) ? (
							<AppText size="sm" color="muted">{d.status === "approved" ? "Approved" : "Rejected"}{d.decidedBy ? " by " + d.decidedBy : ""}{d.decidedOn ? " on " + dfmt(d.decidedOn) : ""}{d.note ? " · " + d.note : ""}</AppText>
						) : null}
						{d.status === "pending" ? (
							<Row>
								<Button label="Reject" variant="danger" size="sm" flex={1} onPress={() => start(d, "reject")} />
								<Button label="Approve" size="sm" flex={1} onPress={() => start(d, "approve")} />
							</Row>
						) : null}
					</Card>
				)) : <Empty text="Nothing here" />}
			</Stack>
			<Sheet footer={
					<>
						<Button label="Approve and apply" block onPress={approve} />
					</>
				} visible={act?.kind === "approve"} title="Approve discount" onClose={() => setAct(null)}>
				<AppText color="muted">{act ? `${act.d.pct}% (${money(act.d.amount)}) on ${act.d.invoice} for ${act.d.cust}. The invoice total goes down once you approve.` : ""}</AppText>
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
					dispatch(decide({ id: act.d.id, status: "rejected", by: user, on: TODAY, note: reason }));
					setAct(null);
					toast("Discount rejected");
				}}
			/>
		</>
	);
}
