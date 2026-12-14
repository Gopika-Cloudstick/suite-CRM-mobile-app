import { useState } from "react";
import { handoverOnServer } from "@/common/api/writes";

import { Banner } from "@/common/components/ui/Feedback";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SwitchGroup, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { AppText } from "@/common/components/ui/AppText";
import { Stack } from "@/common/components/ui/Rows";
import { todayLocal } from "@/common/config/appConfig";
import { useCustomers, useSpecial, useUser } from "@/common/hooks/useLookups";
import { dfmt, money, tfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { deliverBooking } from "@/modules/bookings/store/bookingThunks";
import { handoverSaved } from "@/modules/bookings/store/bookingSlice";
import type { Booking, Handover } from "@/modules/bookings/types/booking.types";
import { balOf } from "@/modules/bookings/utils/bookingMath";
import { returnedCount, liveCount } from "../utils/rentalMath";

interface Props {
	booking: Booking;
	kind: "pickup" | "return";
}

const COPY = {
	pickup: { title: "Pickup handover", who: "Collected by", byCustomer: "Collected by the customer", confirm: "Confirm pickup handover", hint: "Record who takes the garments away. Available once the full balance is paid." },
	return: { title: "Return handover", who: "Returned by", byCustomer: "Returned by the customer", confirm: "Confirm return handover", hint: "Record who brings the garments back. Available once all the garments are received." }
} as const;

const stamp = (at?: string) => (at ? dfmt(at.slice(0, 10)) + (at.length > 10 ? ", " + tfmt(at.slice(11)) : "") : "");

// Who took the garments away, or brought them back. The details are prefilled from the customer, can be edited
// after they are saved, and are only open once the booking is ready for them (as on the website).
export function HandoverCard({ booking: b, kind }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const special = useSpecial();
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const h = b.handovers.find((x) => x.kind === kind);
	const copy = COPY[kind];
	const blank = (x?: Handover) => ({ name: x?.name ?? c.name, phone: x?.phone ?? c.phone, self: x?.self ?? true, idOk: x?.idOk ?? false, notes: x?.notes ?? "" });
	const [f, setF] = useState(() => blank(h));
	const [err, setErr] = useState<{ name?: string; phone?: string }>({});
	const [editing, setEditing] = useState(false);

	const bal = balOf(b);
	const allBack = liveCount(b) > 0 && returnedCount(b) === liveCount(b);
	// Confirming the pickup handover is what delivers the garments, and only after they have been verified.
	const delivering = kind === "pickup" && b.status === "ready_to_deliver";
	// Handing the garments over before the pickup date needs "can override early delivery", as on the website.
	const early = delivering && b.pickup > todayLocal() && !special("override_early_delivery");
	const ready = kind === "pickup" ? b.status !== "booked" && b.status !== "cancelled" && bal <= 0.005 && (!delivering || !!b.verified) && !early : allBack && bal <= 0.005;
	const blocked = ready ? "" : kind === "pickup"
		? early ? "The pickup date is " + dfmt(b.pickup) + ". Handing the garments over before then needs the 'can override early delivery' permission." : b.status === "booked" ? "Mark the booking ready to deliver first." : delivering && bal <= 0.005 && !b.verified ? "Verify the garments first. The booking is marked Delivered once you confirm the pickup handover." : "The balance of " + money(bal) + " must be paid in full before the handover can be confirmed."
		: !allBack ? "Receive all the garments first: the return handover can be confirmed only after every garment is received." : "The balance of " + money(bal) + " must be paid in full before the handover can be confirmed.";
	const reset = () => { setF(blank(h)); setErr({}); setEditing(false); };

	const save = () => {
		const name = f.name.trim();
		const phone = f.phone.trim();
		const e: { name?: string; phone?: string } = {};
		if (!name) e.name = "Enter the person's name";
		if (phone && phone.length !== 10) e.phone = "Enter a 10-digit phone";
		setErr(e);
		if (e.name || e.phone) return;
		dispatch(handoverSaved({ id: b.id, handover: { kind, name, phone, self: f.self, idOk: f.idOk, notes: f.notes.trim(), staff: user } }));
		const payload = { kind, name, phone, self: f.self, idOk: f.idOk, notes: f.notes.trim() };
		setEditing(false);
		// Confirming the pickup handover is the only thing that delivers: the server gets the delivery first, then the handover.
		if (delivering && b.verified) {
			dispatch(deliverBooking(b.id, b.verified.deposit, b.verified.via, payload));
			return;
		}
		handoverOnServer(b.id, payload);
		toast(copy.title + (h ? " updated" : " saved"));
	};

	return (
		<Card collapsible title={copy.title}>
			<Stack>
				{h ? (
					<Banner color="success" title={`${copy.who} ${h.name}`} text={`${h.self ? "The customer" : "A representative"}, ID ${h.idOk ? "checked" : "not checked"}. Confirmed by ${h.staff || "staff"}${h.at ? " on " + stamp(h.at) : ""}.`} />
				) : (
					<AppText size="sm" color={blocked ? "warningText" : "muted"}>{blocked || copy.hint}</AppText>
				)}
				{!h || editing || delivering ? (
					<>
						<TextField label={copy.who} value={f.name} onChange={(v) => { setF({ ...f, name: v }); setErr({ ...err, name: undefined }); }} autoCapitalize="words" disabled={!ready} error={err.name} />
						<TextField label="Phone" keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={f.phone} onChange={(v) => { setF({ ...f, phone: v.replace(/\D/g, "") }); setErr({ ...err, phone: undefined }); }} disabled={!ready} error={err.phone} />
						<SwitchGroup>
							<SwitchRow label={copy.byCustomer} value={f.self} onChange={(v) => ready && setF({ ...f, self: v })} />
							<SwitchRow label="ID proof checked" value={f.idOk} onChange={(v) => ready && setF({ ...f, idOk: v })} />
						</SwitchGroup>
						<TextField label="Notes" multiline value={f.notes} onChange={(v) => setF({ ...f, notes: v })} disabled={!ready} />
						<Button label={h && !delivering ? "Save changes" : copy.confirm} disabled={!ready} onPress={save} block />
						{h && editing ? <Button label="Cancel" variant="ghost" onPress={reset} block /> : null}
					</>
				) : (
					<>
						<KvList rows={[["Phone", h.phone || "-"], ["Notes", h.notes || "-"], ["Recorded by", h.staff || "staff"]]} />
						<Button label="Edit details" variant="ghost" disabled={!ready} onPress={() => { setF(blank(h)); setEditing(true); }} block />
					</>
				)}
			</Stack>
		</Card>
	);
}
