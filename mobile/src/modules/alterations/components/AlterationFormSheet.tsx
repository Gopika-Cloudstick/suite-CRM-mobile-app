import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBookings, useCustomers, useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { dfmt } from "@/common/utils/format";

import { alterationCreateOnServer, alterationUpdateOnServer } from "@/common/api/writes";
import { activeItems, itemAlts } from "@/modules/bookings/utils/bookingMath";

export interface AlterationTarget {
	bid: string;
	gid: string;
	/** Which alteration on the garment (0 is the first). */
	index: number;
}

interface Props {
	visible: boolean;
	onClose: () => void;
	/** The alteration being edited. Without it a new alteration is created. */
	target?: AlterationTarget;
	/** For a new alteration started from a booking: that booking is already chosen. */
	bookingId?: string;
	/** Garment preselected when the sheet is opened from under that garment. */
	garmentId?: string;
}

interface Work {
	loc: string;
	req: string;
	desc: string;
}
const blankWork: Work = { loc: "", req: "", desc: "" };

// New / edit alteration, with the same rules as the website: the location, a tailor and the expected completion date are
// required, the work must be finished on or before the booking's pickup date, a new alteration can list several pieces of
// work on the garment, and changing the tailor of an alteration needs a reason.
export function AlterationFormSheet({ visible, onClose, target, bookingId, garmentId }: Props) {
	const bookings = useBookings();
	const customers = useCustomers();
	const garments = useGarments();
	const [bid, setBid] = useState("");
	const [gid, setGid] = useState("");
	const [main, setMain] = useState<Work>(blankWork);
	const [more, setMore] = useState<Work[]>([]);
	const [tailor, setTailor] = useState("");
	const [due, setDue] = useState("");
	const [reason, setReason] = useState("");
	const editing = !!target;

	const open = bookings.filter((b) => b.status === "booked" || b.status === "ready_to_deliver");
	const booking = bookings.find((b) => b.id === (target?.bid ?? bid));
	const tailors = useSalesStaff("Tailor", booking?.branch);
	const cName = (id: string) => customers.find((c) => c.id === id)?.name ?? "";
	const cPhone = (id: string) => customers.find((c) => c.id === id)?.phone ?? "";
	const gOf = (id: string) => garments.find((g) => g.id === id);
	const current = target && booking ? itemAlts(booking.items.find((i) => i.gid === target.gid)!)[target.index] : undefined;

	useOnOpen(visible, () => {
		setReason("");
		setMore([]);
		if (target && current) {
			setBid(target.bid);
			setGid(target.gid);
			setMain({ loc: current.loc, req: current.req, desc: current.desc });
			setTailor(current.tailor);
			setDue(current.due);
			return;
		}
		setBid(bookingId ?? "");
		setGid(garmentId ?? "");
		setMain(blankWork);
		setTailor("");
		setDue("");
	});

	const pickup = booking?.pickup ?? "";
	// A date already past is kept as it is, so an old alteration can still be edited; a new date cannot be in the past.
	const minDue = current?.due && current.due < TODAY ? current.due : TODAY;
	const tailorChanged = editing && !!current?.tailor && !!tailor && tailor !== current.tailor;
	const patchMore = (i: number, p: Partial<Work>) => setMore((m) => m.map((w, k) => (k === i ? { ...w, ...p } : w)));

	// Every missing or invalid field is found at once and highlighted together; each highlight clears as the field becomes valid.
	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (!editing && !booking) e.booking = "Select a booking";
		if (!editing && !gid) e.gid = "Select a garment";
		if (!main.loc.trim()) e.loc0 = "Location is required";
		more.forEach((w, i) => { if (!w.loc.trim()) e["loc" + (i + 1)] = "Location is required"; });
		if (!tailor) e.tailor = "Select a tailor";
		if (!due) e.due = "Expected completion date is required";
		else if (pickup && due > pickup) e.due = `Must be on or before the pickup date (${dfmt(pickup)})`;
		if (tailorChanged && !reason.trim()) e.reason = "Enter the reason for changing the tailor";
		return e;
	}, visible);
	const save = () => {
		if (!check()) return;
		const b = booking!;
		const clean = (w: Work) => ({ loc: w.loc.trim(), req: w.req.trim(), desc: w.desc.trim(), tailor, due });
		const done = (r: unknown) => { if (r !== undefined) onClose(); };
		if (editing) void alterationUpdateOnServer(b.id, target!.gid, target!.index, clean(main), tailorChanged ? reason.trim() : undefined).then(done);
		else void alterationCreateOnServer(b.id, gid, clean(main), more.map(clean)).then(done);
	};

	const block = (w: Work, set: (p: Partial<Work>) => void, label?: string, err?: string) => (
		<View style={{ gap: 12 }}>
			{label ? <AppText weight="bold">{label}</AppText> : null}
			<TextField label="Location (exact area)" req error={err} maxLength={150} placeholder="Left sleeve, waist, hem..." value={w.loc} onChange={(v) => set({ loc: v })} />
			<TextField label="Requirement" maxLength={250} placeholder="Take in 2 inch" value={w.req} onChange={(v) => set({ req: v })} />
			<TextField label="Description" maxLength={500} placeholder="Note for the tailor" value={w.desc} onChange={(v) => set({ desc: v })} />
		</View>
	);

	return (
		<Sheet
			visible={visible}
			title={editing ? "Edit alteration" : "New alteration"}
			onClose={onClose}
			footer={<Button label="Save alteration" block onPress={save} />}
		>
			<AppText weight="bold">1. Booking and garment</AppText>
			{editing ? (
				<View>
					<AppText weight="semibold">{booking?.id} - {booking ? cName(booking.cust) : ""}</AppText>
					<AppText size="sm" color="muted">{gOf(target!.gid)?.name} {gOf(target!.gid)?.bc}</AppText>
				</View>
			) : (
				<>
					<SelectField
						label="Booking"
						req
						error={errors.booking}
						searchable
						disabled={!!bookingId}
						value={bid}
						placeholder={open.length ? "Select booking" : "No booked or ready bookings"}
						options={open.map((b) => [b.id, `${b.id} - ${cName(b.cust)}${cPhone(b.cust) ? " · " + cPhone(b.cust) : ""}`])}
						onChange={(v) => { setBid(v); setGid(""); setTailor(""); }}
					/>
					<SelectField
						label="Garment"
						req
						error={errors.gid}
						value={gid}
						placeholder={booking ? "Select garment" : "Select a booking first"}
						options={booking ? activeItems(booking).filter((i) => !i.deliveredAt).map((i) => [i.gid, `${gOf(i.gid)?.name} (${gOf(i.gid)?.bc})`]) : []}
						onChange={setGid}
					/>
				</>
			)}

			<AppText weight="bold">2. Alteration work</AppText>
			{block(main, (p) => setMain((m) => ({ ...m, ...p })), more.length ? "Alteration 1" : undefined, errors.loc0)}
			{more.map((w, i) => (
				<View key={i} style={{ gap: 12 }}>
					{block(w, (p) => patchMore(i, p), `Alteration ${i + 2}`, errors["loc" + (i + 1)])}
					<Button label={`Remove alteration ${i + 2}`} size="sm" variant="ghost" onPress={() => setMore((m) => m.filter((_, k) => k !== i))} />
				</View>
			))}
			{editing ? null : <Button label="+ Add alteration" size="sm" variant="ghost" onPress={() => setMore((m) => [...m, { ...blankWork }])} />}

			<AppText weight="bold">3. Assignment</AppText>
			<SelectField label="Assigned tailor" req error={errors.tailor} value={tailor} placeholder={tailors.length ? "Select tailor" : "No tailor available"} options={tailors.map((t) => [t.name, t.name])} onChange={setTailor} />
			<DateField label="Expected completion date" req error={errors.due} min={minDue} max={pickup || undefined} hint={pickup ? `Booking pickup date: ${dfmt(pickup)}. Must be on or before it.` : undefined} value={due} onChange={setDue} />
			{tailorChanged ? <TextField label="Reason for changing the tailor" req error={errors.reason} multiline placeholder="Why is this alteration being given to another tailor?" value={reason} onChange={setReason} /> : null}
		</Sheet>
	);
}
