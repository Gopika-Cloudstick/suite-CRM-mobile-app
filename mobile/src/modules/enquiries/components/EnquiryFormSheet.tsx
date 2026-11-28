import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { LinkText } from "@/common/components/ui/Section";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useBranch, useGarments, useUser } from "@/common/hooks/useLookups";
import { toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CategorySheet } from "@/modules/inventory/components/InventorySheets";
import { addEnquiry, updateEnquiry } from "../store/enquirySlice";
import { nextEnquiryCode, type Enquiry } from "../types/enquiry.types";

interface Props {
	visible: boolean;
	/** The enquiry being edited; leave out for a new one. */
	enquiry?: Enquiry | null;
	onClose: () => void;
}

const blank = { name: "", phone: "", type: "garment", subject: "", event: "", source: "walk_in", cat: "", date: "", qty: "", notes: "" };
const fromEnquiry = (e: Enquiry) => ({ name: e.name, phone: e.phone, type: e.type as string, subject: e.subject, event: e.event, source: e.source, cat: e.cat, date: e.date, qty: e.qty ? String(e.qty) : "", notes: e.notes });

export function EnquiryFormSheet({ visible, enquiry, onClose }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const garments = useGarments();
	const categories = useAppSelector((s) => s.inventory.categories);
	const all = useAppSelector((s) => s.enquiries.enquiries);
	const branch = useBranch();
	const editing = !!enquiry;
	const [f, setF] = useState(blank);
	const [newCat, setNewCat] = useState(false);
	useOnOpen(visible, () => { setF(enquiry ? fromEnquiry(enquiry) : blank); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	// Picking a garment from stock fills in its name and its category.
	const pickGarment = (id: string) => {
		const g = garments.find((x) => x.id === id);
		if (g) setF((x) => ({ ...x, subject: g.name, cat: categories.includes(g.cat) ? g.cat : x.cat }));
	};

	const save = () => {
		const qty = f.qty.trim();
		if (!f.name.trim()) return toast("Enter the name");
		if (!/^\d{10}$/.test(f.phone)) return toast("Phone number must be 10 digits");
		if (f.type === "event" && !f.subject.trim()) return toast("Enter what the customer enquired about");
		if (!editing && !f.cat) return toast("Select a rental category");
		if (qty && (!/^\d+$/.test(qty) || Number(qty) < 1)) return toast("Quantity must be a whole number, 1 or more");
		// A new enquiry cannot be dated in the past; an old one keeps whatever date it was saved with.
		if (!editing && f.date && f.date < TODAY) return toast("The required date cannot be in the past");
		if (!editing && f.type === "event" && f.event && f.event < TODAY) return toast("The event date cannot be in the past");
		if (!editing && !f.notes.trim()) return toast("Enter the reason");
		const details = { name: toTitleCase(f.name.trim()), phone: f.phone, type: f.type as "garment" | "event", subject: f.subject.trim(), event: f.type === "event" ? f.event : "", source: f.source, cat: f.cat, date: f.date, qty, notes: f.notes.trim() };
		if (enquiry) dispatch(updateEnquiry({ id: enquiry.id, changes: details }));
		else dispatch(addEnquiry({ id: "e" + Date.now(), code: nextEnquiryCode(all), status: "new", branch: branch.id, by: user, received: TODAY, followups: [], ...details }));
		onClose();
		toast(editing ? "Enquiry updated" : "Enquiry saved");
	};

	return (
		<>
			<Sheet footer={
					<>
						<Button label={editing ? "Save changes" : "Save enquiry"} block onPress={save} />
					</>
				} visible={visible} title={editing ? "Edit enquiry " + (enquiry?.code ?? "") : "New enquiry"} onClose={onClose}>
				<TextField label="Name" req autoCapitalize="words" value={f.name} onChange={(v) => p("name")(toTitleCase(v))} />
				<TextField label="Phone" req keyboard="phone-pad" maxLength={10} value={f.phone} onChange={(v) => p("phone")(v.replace(/\D/g, ""))} />
				<SelectField label="Enquiry source" value={f.source} onChange={p("source")} options={[["walk_in", "Walk-in"], ["phone", "Phone"], ["whatsapp", "WhatsApp"], ["other", "Other"]]} />
				<SelectField label="Rental category" req={!editing} value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
				<LinkText label="+ New category" onPress={() => setNewCat(true)} />
				{/* New enquiries are always about a garment. An older event enquiry keeps its event fields when edited. */}
				{f.type === "event" ? (
					<>
						<DateField label="Event date" min={editing ? undefined : TODAY} value={f.event} onChange={p("event")} />
						<TextField label="Event" req placeholder="Wedding, reception, graduation..." value={f.subject} onChange={p("subject")} />
					</>
				) : (
					<>
						<SelectField label="Pick a garment from stock (optional)" value="" onChange={pickGarment} options={garments.filter((g) => g.status !== "retired").map((g) => [g.id, g.name + " · " + g.bc])} placeholder="Pick a garment" />
						<TextField label="Product / Garment (optional)" placeholder="Or type a name" value={f.subject} onChange={p("subject")} />
					</>
				)}
				<DateField label="Required date (optional)" min={editing ? undefined : TODAY} value={f.date} onChange={p("date")} />
				<TextField label="Quantity (optional)" keyboard="number-pad" value={f.qty} onChange={(v) => p("qty")(v.replace(/\D/g, ""))} />
				<TextField label="Reason" req={!editing} multiline value={f.notes} onChange={p("notes")} />
			</Sheet>
			<CategorySheet visible={newCat} onClose={() => setNewCat(false)} onAdded={(name) => setF((x) => ({ ...x, cat: name }))} />
		</>
	);
}
