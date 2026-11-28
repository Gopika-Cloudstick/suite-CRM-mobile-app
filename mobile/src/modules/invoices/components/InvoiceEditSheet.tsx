import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useGarments, useUser } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { invoiceNotesSet } from "@/modules/bookings/store/bookingSlice";
import { setItemPrice } from "@/modules/bookings/store/bookingThunks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { activeItems, baseRent } from "@/modules/bookings/utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

// Editing an active invoice: the rent of each garment (raised, never lowered below the booked price, with a reason)
// and the notes. The invoice number stays the same.
export function InvoiceEditSheet({ booking: b, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const garments = useGarments();
	const [rents, setRents] = useState<Record<string, string>>({});
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");
	const [err, setErr] = useState("");
	const editable = b.status === "booked" || b.status === "ready_to_deliver";
	useOnOpen(visible, () => {
		setRents(Object.fromEntries(activeItems(b).map((i) => [i.gid, String(baseRent(i, garments.find((g) => g.id === i.gid)!))])));
		setReason(""); setNotes(b.invoice?.notes ?? ""); setErr("");
	});
	if (!b.invoice) return null;

	const changed = editable ? activeItems(b).filter((i) => Number(rents[i.gid]) !== baseRent(i, garments.find((g) => g.id === i.gid)!)) : [];

	const save = () => {
		for (const i of changed) {
			const g = garments.find((x) => x.id === i.gid)!;
			if (!(Number(rents[i.gid]) >= baseRent(i, g))) return setErr(`${g.name} cannot be lower than ${money(baseRent(i, g))}`);
		}
		if (changed.length && !reason.trim()) return setErr("Enter the reason for changing the amount");
		for (const i of changed) {
			const why = dispatch(setItemPrice(b.id, i.gid, Number(rents[i.gid]), reason));
			if (why) return setErr(why);
		}
		if (notes.trim() !== (b.invoice?.notes ?? "").trim()) dispatch(invoiceNotesSet({ id: b.id, notes: notes.trim(), by: user }));
		onClose();
		toast("Invoice updated, the invoice number is unchanged");
	};

	return (
		<Sheet visible={visible} title={"Edit invoice " + b.invoice.no} onClose={onClose} footer={<Button label="Save changes" block onPress={save} />}>
			<AppText color="muted">The invoice number stays the same. A rent below the booked price is rejected, a higher rent raises the balance.</AppText>
			{editable ? activeItems(b).map((i) => {
				const g = garments.find((x) => x.id === i.gid)!;
				const v = rents[i.gid] ?? "";
				const low = v !== "" && Number(v) < baseRent(i, g);
				return <TextField key={i.gid} label={g.name} keyboard="decimal-pad" value={v} onChange={(t) => { setRents((p) => ({ ...p, [i.gid]: t.replace(/[^\d.]/g, "") })); setErr(""); }} hint={"Booked price " + money(baseRent(i, g))} error={low ? "Cannot be lower than " + money(baseRent(i, g)) : undefined} />;
			}) : <AppText size="sm" color="muted">The garments are already with the customer, so their rent can no longer be changed.</AppText>}
			{changed.length ? <TextField label="Reason for the change" req multiline value={reason} onChange={(t) => { setReason(t); setErr(""); }} /> : null}
			<TextField label="Notes" multiline value={notes} onChange={setNotes} />
			{err ? <AppText size="sm" color="danger" accessibilityRole="alert">{err}</AppText> : null}
		</Sheet>
	);
}
