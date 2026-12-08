import { useAppDispatch } from "@/store/hooks";
import { invoiceNotesOnServer } from "@/common/api/writes";
import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useGarments } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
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
	const changed = editable ? activeItems(b).filter((i) => Number(rents[i.gid]) !== baseRent(i, garments.find((g) => g.id === i.gid)!)) : [];
	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		for (const i of changed) {
			const g = garments.find((x) => x.id === i.gid)!;
			if (!(Number(rents[i.gid]) >= baseRent(i, g))) e["rent" + i.gid] = `Cannot be lower than ${money(baseRent(i, g))}`;
		}
		if (changed.length && !reason.trim()) e.reason = "Enter the reason for changing the amount";
		return e;
	}, visible);
	if (!b.invoice) return null;

	const save = () => {
		if (!check()) return;
		for (const i of changed) {
			const why = dispatch(setItemPrice(b.id, i.gid, Number(rents[i.gid]), reason));
			if (why) return setErr(why);
		}
		if (notes.trim() !== (b.invoice?.notes ?? "").trim()) void invoiceNotesOnServer(b.invoice!.no, notes.trim());
		onClose();
		toast("Invoice updated, the invoice number is unchanged");
	};

	return (
		<Sheet visible={visible} title={"Edit invoice " + b.invoice.no} onClose={onClose} footer={<Button label="Save changes" block onPress={save} />}>
			<AppText color="muted">The invoice number stays the same. A rent below the booked price is rejected, a higher rent raises the balance.</AppText>
			{editable ? activeItems(b).map((i) => {
				const g = garments.find((x) => x.id === i.gid)!;
				const v = rents[i.gid] ?? "";
				
				return <TextField key={i.gid} label={g.name} error={errors["rent" + i.gid]} keyboard="decimal-pad" value={v} onChange={(t) => { setRents((p) => ({ ...p, [i.gid]: t.replace(/[^\d.]/g, "") })); setErr(""); }} hint={"Booked price " + money(baseRent(i, g))} />;
			}) : <AppText size="sm" color="muted">The garments are already with the customer, so their rent can no longer be changed.</AppText>}
			{changed.length ? <TextField label="Reason for the change" req error={errors.reason} multiline value={reason} onChange={(t) => { setReason(t); setErr(""); }} /> : null}
			<TextField label="Notes" multiline value={notes} onChange={setNotes} />
			{err ? <AppText size="sm" color="danger" accessibilityRole="alert">{err}</AppText> : null}
		</Sheet>
	);
}
