import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { Kv } from "@/common/components/ui/Kv";
import { Sheet } from "@/common/components/ui/Sheet";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { PaymentLinesEditor, blankPayLine, type PayLine } from "./PaymentLinesEditor";
import { recordPayment } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { balOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}


// Collects the balance of a booking. The payment can be split into several lines, each with its own amount and mode.
export function PaymentSheet({ booking, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const years = useAppSelector((s) => s.branches.years);
	const bal = balOf(booking);
	const [lines, setLines] = useState<PayLine[]>([blankPayLine(String(bal))]);
	useOnOpen(visible, () => setLines([blankPayLine(String(bal))]));
	const entered = Math.round(lines.reduce((s, l) => s + (+l.amt || 0), 0) * 100) / 100;
	const remaining = Math.round((bal - entered) * 100) / 100;

	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		const over = lines.every((l) => +l.amt > 0) && entered > bal;
		lines.forEach((l, i) => {
			if (!(+l.amt > 0)) e["amt" + i] = "Enter an amount";
			else if (over) e["amt" + i] = "Payments add up to more than the balance";
			if (l.mode !== "cash" && !l.bank) e["bank" + i] = "Select the bank";
		});
		return e;
	}, visible);
	const save = () => {
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		if (!check()) return;
		lines.forEach((l) => dispatch(recordPayment(booking.id, +l.amt, l.mode, l.ref || l.bank, l.mode === "cash" ? "" : l.bank, l.ref)));
		onClose();
		toast(lines.length > 1 ? lines.length + " payments recorded" : "Payment recorded");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Record payment" block onPress={save} />
				</>
			} visible={visible} title={"Add payment · " + (booking.invoice?.no ?? "")} onClose={onClose}>
			<Kv label="Balance" value={money(bal)} />
			<Kv label="Entered" value={money(entered)} />
			<Kv label="Remaining after this" value={money(Math.max(0, remaining))} last />
			<PaymentLinesEditor lines={lines} onChange={setLines} remaining={remaining} errors={errors} />
		</Sheet>
	);
}
