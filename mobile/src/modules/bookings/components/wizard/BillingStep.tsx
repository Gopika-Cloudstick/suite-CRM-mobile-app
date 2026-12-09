import { View } from "react-native";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { BankField } from "@/common/components/ui/BankField";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { Flex, Row, Stack } from "@/common/components/ui/Rows";
import { DISCOUNT_REASONS, PAY_MODES } from "@/common/config/appConfig";
import { useBranch, useCfg, useDiscountRights, useGarments } from "@/common/hooks/useLookups";
import { money } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import type { BookingDraft, DraftPayment } from "../../types/booking.types";
import { nbTotals } from "../../utils/draftMath";
import { DraftSummary } from "./DraftSummary";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
	errors?: Record<string, string>;
}

export function BillingStep({ draft, set, errors = {} }: Props) {
	const cfg = useCfg();
	const garments = useGarments();
	const branches = useAppSelector((s) => s.branches.branches);
	const fallback = useBranch();
	const branch = branches.find((b) => b.id === draft.branch) ?? fallback;
	const { limit } = useDiscountRights();
	const t = nbTotals(draft, garments, cfg, branch, limit);
	const payPatch = (i: number, p: Partial<DraftPayment>) => set("pays", draft.pays.map((x, k) => (k === i ? { ...x, ...p } : x)));

	return (
		<>
			<DraftSummary draft={draft} />
			<Card collapsible title="Booking billing & advance payment">
				<Stack>
					<SelectField label="Discount type" value={draft.discMode} onChange={(v) => set("discMode", v as BookingDraft["discMode"])} options={[["percent", "Percent (%)"], ["amount", "Amount (₹)"]]} />
					<TextField label={`Discount ${draft.discMode === "percent" ? "(%)" : "(₹)"}`} error={errors.discount} keyboard="decimal-pad" placeholder="0" value={draft.disc} onChange={(v) => set("disc", v)} hint={t.pend ? `${t.pend.pct}% is above your limit of ${limit}%. It is NOT taken off now: the booking is created at full price and the discount is sent for approval.` : `Your limit is ${limit}%. Above it the discount is sent for approval and applies once approved.`} />
					<SelectField label="Discount reason category" req={t.want > 0} error={errors.discCat} value={draft.discCat} onChange={(v) => set("discCat", v)} options={DISCOUNT_REASONS} placeholder="Select a category" />
					<TextField label="Discount reason" req={t.want > 0} error={errors.discReason} value={draft.discReason} onChange={(v) => set("discReason", v)} />
					<TextField label="Care of" value={draft.discCare} onChange={(v) => set("discCare", v)} hint="Who the discount is given in the name of (optional)" />
					{t.depPct > 0 ? <TextField label="Security deposit" keyboard="decimal-pad" placeholder={String(t.depDefault)} value={draft.deposit} onChange={(v) => set("deposit", v)} hint={`Leave empty for the default (${money(t.depDefault)})`} /> : null}
				</Stack>
			</Card>
			<Card collapsible title={t.paid >= t.total && t.total > 0 ? "Full Amount Paid" : "Advance payment received"}>
				<AppText size="sm" color="muted" style={{ marginBottom: 10 }}>
					{cfg.enforceAdvance ? "Required" : "Suggested"} advance <AppText size="sm" weight="bold">{money(t.req)}</AppText>. {cfg.enforceAdvance ? "Collect at least this now; the rest is due at pickup." : "Collect any amount up to the total now; the rest is due at pickup."}
				</AppText>
				{draft.pays.map((p, i) => (
					<Stack key={i}>
						<Row top>
							<Flex><TextField label="Amount" error={i === 0 ? errors.paid : undefined} keyboard="decimal-pad" value={p.amt} onChange={(v) => payPatch(i, { amt: v })} /></Flex>
							<Flex><SelectField label="Mode" value={p.mode} onChange={(v) => payPatch(i, { mode: v })} options={PAY_MODES} /></Flex>
						</Row>
						{p.mode !== "cash" ? (
							<Row top>
								<Flex><BankField error={errors["bank:" + i]} value={p.bank} onChange={(v) => payPatch(i, { bank: v })} /></Flex>
								<Flex><TextField label="Reference" value={p.ref} onChange={(v) => payPatch(i, { ref: v })} /></Flex>
							</Row>
						) : null}
						{draft.pays.length > 1 ? <Button label="Remove payment" variant="ghost" size="sm" onPress={() => set("pays", draft.pays.filter((_, k) => k !== i))} /> : null}
					</Stack>
				))}
				<View style={{ marginTop: 12, marginBottom: 8 }}><Button label="Add payment line" icon="plus" variant="ghost" size="sm" onPress={() => set("pays", [...draft.pays, { amt: "", mode: "cash", bank: "", ref: "" }])} /></View>
				<Kv label="Collected now" value={money(t.paid)} />
				<Kv label="Balance due at pickup" value={money(t.bal)} last />
			</Card>
			<Card>
				<TextField label="Notes" multiline value={draft.notes} onChange={(v) => set("notes", v)} />
			</Card>
		</>
	);
}

