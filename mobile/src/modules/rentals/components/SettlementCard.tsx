import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Banner } from "@/common/components/ui/Feedback";
import { BankField } from "@/common/components/ui/BankField";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Stack } from "@/common/components/ui/Rows";
import { PAY_MODES } from "@/common/config/appConfig";
import { useCan, useCfg, useUser } from "@/common/hooks/useLookups";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { depositSettled } from "@/modules/bookings/store/bookingSlice";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { settlementOf, type Settlement } from "../utils/rentalMath";

const STATE_TEXT = { none: "No deposit collected", held: "Held, not settled yet", settled: "Settled" } as const;

/** The deposit figures: collected, what the late fee and damage take, what goes back and what stays due. */
export function SettlementRows({ s }: { s: Settlement }) {
	return (
		<KvList rows={[
			["Deposit collected", money(s.collected)],
			["Late fee", money(s.lateFee)],
			["Damage", money(s.damage)],
			["Deductions", money(s.deductions)],
			["Refundable", <AppText key="r" weight="semibold" color="success">{money(s.refundable)}</AppText>],
			["Extra due", <AppText key="e" weight="semibold" color={s.extraDue > 0 ? "danger" : "text"}>{money(s.extraDue)}</AppText>],
			["Deposit status", STATE_TEXT[s.status]]
		]} />
	);
}

function closedText(b: Booking, s: Settlement) {
	if (b.status !== "returned") return `Settlement opens once every garment is returned (the booking is ${b.status.replace(/_/g, " ")} now).`;
	if (s.status === "none") return "No security deposit was collected for this booking, so there is nothing to settle here. The late fee and damage are collected with the balance.";
	return "Settlement opens once every garment is returned and a deposit is held.";
}

// The deposit of a returned booking: what it covers, what goes back, and the form that settles it (the refund mode
// and its bank and reference, as on the website).
export function SettlementCard({ booking: b }: { booking: Booking }) {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const user = useUser();
	const can = useCan();
	const s = settlementOf(b, cfg);
	const d = b.deposit;
	const [mode, setMode] = useState("cash");
	const [bank, setBank] = useState("");
	const [ref, setRef] = useState("");
	const { errors, check } = useFormErrors(() => (mode !== "cash" && s.refundable > 0 && !bank ? { bank: "Select the bank" } : {}));
	if (!d) return null;
	const open = b.status === "returned" && s.status === "held";
	const needBank = mode !== "cash" && s.refundable > 0;

	const settle = () => {
		if (!check()) return;
		dispatch(depositSettled({ id: b.id, by: user, mode, bank: needBank ? bank : "", ref: s.refundable > 0 ? ref.trim() : "" }));
		toast("Deposit settled");
	};

	return (
		<>
			<Card collapsible title="Deposit settlement">
				<Stack>
					<SettlementRows s={s} />
					{s.status === "settled" ? (
						<Banner color="success" title="Deposit settled" text={`${s.refundable > 0 ? money(d.refund?.amount ?? s.refundable) + " was refunded to the customer" + (d.refund ? " (" + d.refund.mode.replace(/_/g, " ") + (d.refund.bank || d.refund.ref ? ", " + (d.refund.bank || d.refund.ref) : "") + ")" : "") + "." : "Nothing was left to refund."}${s.extraDue > 0 ? " " + money(s.extraDue) + " is still due on the invoice." : ""}`} />
					) : null}
					{open && can("Rental", "change") ? (
						<>
							<SelectField label="Refund mode" value={mode} onChange={setMode} options={PAY_MODES} />
							{needBank ? <BankField req error={errors.bank} value={bank} onChange={setBank} /> : null}
							<TextField label="Reference" value={ref} onChange={setRef} />
							<AppText size="sm" color="muted">{s.refundable > 0 ? money(s.refundable) + " will be refunded to the customer." : "The deposit is fully used, nothing will be refunded."}{s.extraDue > 0 ? " " + money(s.extraDue) + " will stay due on the invoice." : ""}</AppText>
							<Button label="Settle deposit" block onPress={settle} />
						</>
					) : null}
					{!open && s.status !== "settled" ? <AppText size="sm" color="muted">{closedText(b, s)}</AppText> : null}
				</Stack>
			</Card>
			<Card collapsible title="How settlement works">
				<Stack gap={6}>
					<AppText size="sm" color="muted">• The late fee is recovered from the security deposit first, then any damage cost.</AppText>
					<AppText size="sm" color="muted">• Whatever is left of the deposit is refunded to the customer.</AppText>
					<AppText size="sm" color="muted">• If late fee and damage exceed the deposit, the extra amount stays due on the invoice.</AppText>
				</Stack>
			</Card>
		</>
	);
}
