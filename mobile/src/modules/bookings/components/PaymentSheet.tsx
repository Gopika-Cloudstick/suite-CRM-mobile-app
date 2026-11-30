import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { Sheet } from "@/common/components/ui/Sheet";
import { BANKS, PAY_MODES } from "@/common/config/appConfig";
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

export function PaymentSheet({ booking, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const years = useAppSelector((s) => s.branches.years);
	const [amt, setAmt] = useState("");
	const [mode, setMode] = useState("cash");
	const [bank, setBank] = useState("");
	const [ref, setRef] = useState("");
	const bal = balOf(booking);
	useOnOpen(visible, () => { setAmt(String(bal)); setMode("cash"); setBank(""); setRef(""); });

	const save = () => {
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		const a = +amt;
		if (!(a > 0)) return toast("Enter an amount");
		if (a > bal) return toast("Amount is more than the balance");
		if (mode !== "cash" && !bank) return toast("Select the bank");
		dispatch(recordPayment(booking.id, a, mode, ref || bank, mode === "cash" ? "" : bank, ref));
		onClose();
		toast("Payment recorded");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Record payment" block onPress={save} />
				</>
			} visible={visible} title={"Add payment · " + (booking.invoice?.no ?? "")} onClose={onClose}>
			<Kv label="Balance" value={money(bal)} last />
			<TextField label="Amount" value={amt} onChange={setAmt} keyboard="decimal-pad" />
			<SelectField label="Mode" value={mode} onChange={setMode} options={PAY_MODES} />
			{mode !== "cash" ? (
				<>
					<SelectField label="Bank" value={bank} onChange={setBank} options={BANKS.map((b) => [b, b])} placeholder="Select bank" />
					<TextField label="Reference" value={ref} onChange={setRef} />
				</>
			) : null}
		</Sheet>
	);
}
