import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useUser } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { invoiceClosed } from "@/modules/bookings/store/bookingSlice";
import { cancelBooking } from "@/modules/bookings/store/bookingThunks";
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
	const dispatch = useAppDispatch();
	const user = useUser();
	const [action, setAction] = useState("cancelled");
	const [reason, setReason] = useState("");
	const [sure, setSure] = useState("");
	const open = b.status === "booked" || b.status === "ready_to_deliver";
	useOnOpen(visible, () => { setAction(open ? "cancelled" : "closed"); setReason(""); setSure(""); });
	const options = open ? ACTIONS : ACTIONS.slice(1);

	const run = () => {
		if (action === "cancelled" && !reason.trim()) return toast("A reason is required");
		if (action === "cancelled" && sure.trim().toUpperCase() !== "CANCEL") return toast("Type CANCEL to confirm");
		if (action === "cancelled") dispatch(cancelBooking(b.id, reason.trim()));
		else dispatch(invoiceClosed({ id: b.id, reason: reason.trim() || "Closed", by: user }));
		onClose();
		toast(action === "cancelled" ? "Invoice cancelled" : "Invoice closed");
	};

	return (
		<Sheet visible={visible} title="Change invoice status" onClose={onClose} footer={<Button label={action === "cancelled" ? "Cancel invoice" : "Close invoice"} variant={action === "cancelled" ? "danger" : "solid"} block onPress={run} />}>
			<SelectField label="Action" value={action} onChange={setAction} options={options} />
			<AppText color="muted">{HELP[action]}</AppText>
			{!open ? <AppText size="sm" color="muted">The invoice can be cancelled only before the garments are handed over.</AppText> : null}
			<TextField label="Reason" req={action === "cancelled"} multiline value={reason} onChange={setReason} />
			{action === "cancelled" ? <TextField label="Type CANCEL to confirm" value={sure} onChange={setSure} autoCapitalize="characters" /> : null}
		</Sheet>
	);
}
