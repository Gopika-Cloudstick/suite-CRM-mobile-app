import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useGarments, useUser } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addEnquiry } from "../store/enquirySlice";

interface Props {
	visible: boolean;
	onClose: () => void;
}

const blank = { name: "", phone: "", type: "garment", subject: "", event: "", source: "walk_in", cat: "", date: "", qty: "", notes: "" };

export function EnquiryFormSheet({ visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const garments = useGarments();
	const categories = useAppSelector((s) => s.inventory.categories);
	const count = useAppSelector((s) => s.enquiries.enquiries.length);
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => { setF(blank); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		if (!f.name.trim()) return toast("Enter the name");
		if (!/^\d{10}$/.test(f.phone)) return toast("Phone number must be 10 digits");
		if (!f.cat) return toast("Select a rental category");
		dispatch(addEnquiry({ id: "e" + Date.now(), code: "ENQ-" + String(113 + count - 5).padStart(4, "0"), name: f.name, phone: f.phone, type: f.type as "garment" | "event", subject: f.subject, event: f.event, source: f.source, cat: f.cat, date: f.date, qty: f.qty, status: "new", notes: f.notes, by: user, followups: [] }));
		onClose();
		toast("Enquiry saved");
	};

	return (
		<Sheet visible={visible} title="New enquiry" onClose={onClose}>
			<TextField label="Name" req autoCapitalize="words" value={f.name} onChange={p("name")} />
			<TextField label="Phone" req keyboard="phone-pad" maxLength={10} value={f.phone} onChange={(v) => p("phone")(v.replace(/\D/g, ""))} />
			<SelectField label="Enquiry type" value={f.type} onChange={p("type")} options={[["garment", "Garment"], ["event", "Event"]]} />
			<SelectField label="Enquiry source" value={f.source} onChange={p("source")} options={[["walk_in", "Walk-in"], ["phone", "Phone"], ["whatsapp", "WhatsApp"], ["other", "Other"]]} />
			<SelectField label="Rental category" req value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
			{f.type === "event" ? (
				<>
					<DateField label="Event date" min={TODAY} value={f.event} onChange={p("event")} />
					<TextField label="Event" placeholder="Wedding, reception, graduation..." value={f.subject} onChange={p("subject")} />
				</>
			) : (
				<SelectField label="Product / Garment (optional)" value={f.subject} onChange={p("subject")} options={garments.map((g) => [g.name, g.name])} placeholder="Pick a garment" />
			)}
			<DateField label="Required date (optional)" min={TODAY} value={f.date} onChange={p("date")} />
			<TextField label="Quantity (optional)" keyboard="number-pad" value={f.qty} onChange={p("qty")} />
			<TextField label="Notes" multiline value={f.notes} onChange={p("notes")} />
			<Button label="Save enquiry" block onPress={save} />
		</Sheet>
	);
}
