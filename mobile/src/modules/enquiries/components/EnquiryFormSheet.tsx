import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { LinkText } from "@/common/components/ui/Section";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { useAllBookings, useBranch, useCategoryAccess, useCustomers, useGarments, useScope } from "@/common/hooks/useLookups";
import { toTitleCase } from "@/common/utils/format";

import { useAppSelector } from "@/store/hooks";
import { canBook } from "@/modules/bookings/utils/bookingMath";
import { CategorySheet } from "@/modules/inventory/components/InventorySheets";
import { enquirySaveOnServer } from "@/common/api/writes";
import type { Enquiry } from "../types/enquiry.types";

interface Props {
	visible: boolean;
	/** The enquiry being edited; leave out for a new one. */
	enquiry?: Enquiry | null;
	onClose: () => void;
}

const blank ={ name: "", phone: "", type: "garment", subject: "", event: "", source: "walk_in", cat: "", date: "", qty: "", notes: "", branch: "", garment: "" };
const fromEnquiry = (e: Enquiry) => ({ name: e.name, phone: e.phone, type: e.type as string, subject: e.subject, event: e.event, source: e.source, cat: e.cat, date: e.date, qty: e.qty ? String(e.qty) : "", notes: e.notes, branch: e.branch, garment: e.garment ?? "" });

export function EnquiryFormSheet({ visible, enquiry, onClose }: Props) {
	const garments = useGarments();
	const categories = useAppSelector((s) => s.inventory.categories).filter((c) => c.active).map((c) => c.name);
	const branch = useBranch();
	const editing = !!enquiry;
	const scope = useScope();
	const allBookings = useAllBookings();
	const buffer = useAppSelector((s) => s.settings.bufferDays);
	const branches = useAppSelector((s) => s.branches.branches);
	const customers = useCustomers();
	const [f, setF] = useState(blank);
	// Someone who works in one branch records enquiries for it; someone working across all branches chooses.
	const branchId = editing ? (enquiry?.branch ?? branch.id) : scope.all ? f.branch : branch.id;
	const [newCat, setNewCat] = useState(false);
	const seeCategories = useCategoryAccess();
	useOnOpen(visible, () => { setF(enquiry ? fromEnquiry(enquiry) : blank); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	// Typing the phone number of an existing customer fills in that customer's name (new enquiries only).
	const onPhone = (raw: string) => {
		const phone = raw.replace(/\D/g, "");
		const same = (c: { phone?: string }) => (c.phone ?? "").replace(/\D/g, "").slice(-10) === phone;
		const match = !editing && phone.length === 10 ? (customers.find((c) => same(c) && c.type === "rental") ?? customers.find(same)) : undefined;
		setF((x) => ({ ...x, phone, ...(match?.name ? { name: toTitleCase(match.name) } : {}) }));
	};

	// Picking a garment from stock fills in its name and its category.
	const pickGarment = (id: string) => {
		if (id === "") { setF((x) => ({ ...x, garment: "", subject: "" })); return; }
		const g = garments.find((x) => x.id === id);
		if (g) setF((x) => ({ ...x, subject: g.name, garment: g.id, cat: categories.includes(g.cat) ? g.cat : x.cat }));
	};

	const { errors, check } = useFormErrors(() => {
		const qty = f.qty.trim();
		const e: Record<string, string> = {};
		if (!f.name.trim()) e.name = "Enter the name";
		if (!editing && !branchId) e.branch = "Select the branch";
		if (!/^\d{10}$/.test(f.phone)) e.phone = "Phone number must be 10 digits";
		if (f.type === "event" && !f.subject.trim()) e.subject = "Enter what the customer enquired about";
		if (!editing && !f.cat) e.cat = "Select a rental category";
		if (qty && (!/^\d+$/.test(qty) || Number(qty) < 1)) e.qty = "Quantity must be a whole number, 1 or more";
		// A new enquiry cannot be dated in the past; an old one keeps whatever date it was saved with.
		if (!editing && f.date && f.date < TODAY) e.date = "The required date cannot be in the past";
		if (!editing && f.type === "event" && f.event && f.event < TODAY) e.event = "The event date cannot be in the past";
		if (!editing && !f.notes.trim()) e.notes = "Enter the reason";
		return e;
	}, visible);
	const save = () => {
		const qty = f.qty.trim();
		if (!check()) return;
		const details = { name: toTitleCase(f.name.trim()), phone: f.phone, type: f.type as "garment" | "event", subject: f.subject.trim(), event: f.type === "event" ? f.event : "", source: f.source, cat: f.cat, garment: f.type === "garment" && f.garment ? f.garment : undefined, date: f.date, qty, notes: f.notes.trim() };
		// Sent to the server; the list reloads from it, so the enquiry shows with its real number.
		enquirySaveOnServer(details, branchId, enquiry?.id);
		onClose();
	};

	return (
		<>
			<Sheet footer={
					<>
						<Button label={editing ? "Save changes" : "Save enquiry"} block onPress={save} />
					</>
				} visible={visible} title={editing ? "Edit enquiry " + (enquiry?.code ?? "") : "New enquiry"} onClose={onClose}>
				{!editing && scope.all ? <SelectField label="Branch" req error={errors.branch} value={f.branch} onChange={(v) => setF((x) => ({ ...x, branch: v, garment: "" }))} options={branches.map((b) => [b.id, b.name])} placeholder="Select branch" /> : null}
				<TextField label="Name" req error={errors.name} autoCapitalize="words" value={f.name} onChange={(v) => p("name")(toTitleCase(v))} />
				<TextField label="Phone" req error={errors.phone} keyboard="phone-pad" maxLength={10} value={f.phone} onChange={onPhone} />
				<SelectField label="Enquiry source" value={f.source} onChange={p("source")} options={[["walk_in", "Walk-in"], ["phone", "Phone"], ["whatsapp", "WhatsApp"], ["other", "Other"]]} />
				<SelectField label="Rental category" req={!editing} error={errors.cat} value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
				{seeCategories ? <LinkText label="+ New category" onPress={() => setNewCat(true)} /> : null}
				{/* New enquiries are always about a garment. An older event enquiry keeps its event fields when edited. */}
				{f.type === "event" ? (
					<>
						<DateField label="Event date" error={errors.event} min={editing ? undefined : TODAY} value={f.event} onChange={p("event")} />
						<TextField label="Event" req error={errors.subject} placeholder="Wedding, reception, graduation..." value={f.subject} onChange={p("subject")} />
					</>
				) : (
					<>
						<SelectField label="Product / Garment (optional)" value={f.garment} onChange={pickGarment} searchable hint={!f.garment && f.subject ? "Saved as: " + f.subject : undefined} options={garments.filter((g) => canBook(g, f.date || TODAY, f.date || TODAY, allBookings, buffer) && (!branchId || g.branch === branchId) && (!f.cat || g.cat === f.cat)).map((g): [string, string] => [g.id, g.name + " · " + g.bc])} placeholder={branchId ? "Pick a garment" : "Select the branch first"} disabled={!branchId} />
					</>
				)}
				<DateField label="Required date (optional)" error={errors.date} min={editing ? undefined : TODAY} value={f.date} onChange={p("date")} />
				<TextField label="Quantity (optional)" error={errors.qty} keyboard="number-pad" value={f.qty} onChange={(v) => p("qty")(v.replace(/\D/g, ""))} />
				<TextField label="Reason" req={!editing} error={errors.notes} multiline value={f.notes} onChange={p("notes")} />
			</Sheet>
			<CategorySheet visible={newCat} onClose={() => setNewCat(false)} onAdded={(name) => setF((x) => ({ ...x, cat: name }))} />
		</>
	);
}
