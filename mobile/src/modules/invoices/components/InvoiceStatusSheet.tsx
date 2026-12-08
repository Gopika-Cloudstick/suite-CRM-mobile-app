import { invoiceStatusOnServer } from "@/common/api/writes";
import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";

import type { Booking } from "@/modules/bookings/types/booking.types";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

const ACTIONS: [string, string][] = [["cancelled", "Cancel invoice"], ["closed", "Close invoice"]];
const HELP: Record<string, string> = {
	cancelled: "Cancels the invoice and the booking. No refund is made: payments already collected stay recorded.",
	closed: "Marks the invoice as finished. A closed invoice no longer accepts payments, so close it only once the booking is settled."
};

// Changing what happens to an active invoice, as on the website: cancel it (which cancels the booking, with no refund) or close it.
export function InvoiceStatusSheet({ booking: b, visible, onClose }: Props) {
	const [action, setAction] = useState("cancelled");
	const [reason, setReason] = useState("");
	const [sure, setSure] = useState("");
	const open = b.status === "booked" || b.status === "ready_to_deliver";
	useOnOpen(visible, () => { setAction(open ? "cancelled" : "closed"); setReason(""); setSure(""); });
	const options = open ? ACTIONS : ACTIONS.slice(1);

	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (action === "cancelled" && !reason.trim()) e.reason = "A reason is required";
		if (action === "cancelled" && sure.trim().toUpperCase() !== "CANCEL") e.sure = "Type CANCEL to confirm";
		return e;
	}, visible);
	const run = () => {
		if (!check()) return;
		void invoiceStatusOnServer(b.invoice!.no, action === "cancelled" ? "cancelled" : "closed", reason.trim()).then((r) => { if (r !== undefined) onClose(); });
	};

	return (
		<Sheet visible={visible} title="Change invoice status" onClose={onClose} footer={<Button label={action === "cancelled" ? "Cancel invoice" : "Close invoice"} variant={action === "cancelled" ? "danger" : "solid"} block onPress={run} />}>
			<SelectField label="Action" value={action} onChange={setAction} options={options} />
			<AppText color="muted">{HELP[action]}</AppText>
			{!open ? <AppText size="sm" color="muted">The invoice can be cancelled only before the garments are handed over.</AppText> : null}
			<TextField label="Reason" req={action === "cancelled"} error={errors.reason} multiline value={reason} onChange={setReason} />
			{action === "cancelled" ? <TextField label="Type CANCEL to confirm" req error={errors.sure} value={sure} onChange={setSure} autoCapitalize="characters" /> : null}
		</Sheet>
	);
}
