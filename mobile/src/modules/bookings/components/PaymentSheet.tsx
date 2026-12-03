import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { BankField } from "@/common/components/ui/BankField";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Row, Flex, Stack } from "@/common/components/ui/Rows";
import { Kv } from "@/common/components/ui/Kv";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES } from "@/common/config/appConfig";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { recordPayment } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { balOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

interface Line { amt: string; mode: string; bank: string; ref: string }
const blank = (amt = ""): Line => ({ amt, mode: "cash", bank: "", ref: "" });

// Collects the balance of a booking. The payment can be split into several lines, each with its own amount and mode.
export function PaymentSheet({ booking, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const years = useAppSelector((s) => s.branches.years);
	const bal = balOf(booking);
	const [lines, setLines] = useState<Line[]>([blank(String(bal))]);
	useOnOpen(visible, () => setLines([blank(String(bal))]));
	const patch = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, ...p } : x)));
	const entered = Math.round(lines.reduce((s, l) => s + (+l.amt || 0), 0) * 100) / 100;
	const remaining = Math.round((bal - entered) * 100) / 100;

	const save = () => {
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		if (lines.some((l) => !(+l.amt > 0))) return toast("Enter an amount for every payment line");
		if (entered > bal) return toast("Payments add up to more than the balance");
		if (lines.some((l) => l.mode !== "cash" && !l.bank)) return toast("Select the bank for each non-cash payment");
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
			{lines.map((l, i) => (
				<Stack key={i}>
					<Row>
						<Flex><TextField label="Amount" value={l.amt} onChange={(v) => patch(i, { amt: v.replace(/[^\d.]/g, "") })} keyboard="decimal-pad" /></Flex>
						<Flex><SelectField label="Mode" value={l.mode} onChange={(v) => patch(i, { mode: v })} options={PAY_MODES} /></Flex>
					</Row>
					{l.mode !== "cash" ? (
						<Row>
							<Flex><BankField value={l.bank} onChange={(v) => patch(i, { bank: v })} /></Flex>
							<Flex><TextField label="Reference" value={l.ref} onChange={(v) => patch(i, { ref: v })} /></Flex>
						</Row>
					) : null}
					{lines.length > 1 ? <Button label="Remove payment" variant="ghost" size="sm" onPress={() => setLines((ls) => ls.filter((_, k) => k !== i))} /> : null}
				</Stack>
			))}
			<Button label="Add payment line" icon="plus" variant="ghost" size="sm" onPress={() => setLines((ls) => [...ls, blank(remaining > 0 ? String(remaining) : "")])} />
		</Sheet>
	);
}
