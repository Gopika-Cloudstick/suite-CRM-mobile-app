import { cleanPin, pinError } from "@/common/utils/pincode";
import { useState } from "react";
import { customerSaveOnServer } from "@/common/api/writes";
import * as DocumentPicker from "expo-document-picker";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { AppText } from "@/common/components/ui/AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { ID_RULES, TODAY } from "@/common/config/appConfig";
import { useBranch, useCfg, useScope } from "@/common/hooks/useLookups";
import { toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { chooseFromLibrary, MAX_UPLOAD_BYTES, takePhoto } from "@/common/utils/photoPicker";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addCustomer, updateCustomer } from "../store/customerSlice";
import type { Customer, CustomerInput } from "../types/customer.types";

interface Props {
	visible: boolean;
	customer?: Customer;
	sale?: boolean;
	onClose: () => void;
}

const blank: CustomerInput = { name: "", phone: "", email: "", city: "", address: "", pincode: "", idType: "", idNo: "" };

export function CustomerFormSheet({ visible, customer, sale, onClose }: Props) {
	const dispatch = useAppDispatch();
	const { colors } = useTheme();
	const all = useAppSelector((s) => s.customers.customers);
	const total = all.length;
	const cfg = useCfg();
	const branches = useAppSelector((s) => s.branches.branches);
	const current = useBranch();
	const scope = useScope();
	const [f, setF] = useState<CustomerInput>(blank);
	const [branchId, setBranchId] = useState(current.id);
	const [doc, setDoc] = useState("");
	// The phone file of a newly attached ID proof; empty when the saved one is kept.
	const [docUri, setDocUri] = useState("");
	// For "Other" the staff type the name of the ID proof themselves.
	const [kind, setKind] = useState("");
	const [custom, setCustom] = useState("");
	// Every problem found when Save is pressed, by field, so all of them show together; a field's message goes as soon as it is edited.
	const [errors, setErrors] = useState<Record<string, string>>({});
	const clear = (...keys: string[]) => setErrors((e) => (keys.some((k) => k in e) ? Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))) : e));

	useOnOpen(visible, () => {
		const t = customer?.idType ?? "";
		const known = !!ID_RULES[t] || t === "";
		setF(customer ? { name: customer.name, phone: customer.phone, email: customer.email, city: customer.city, address: customer.address, pincode: customer.pincode ?? "", idType: t, idNo: customer.idNo } : blank);
		setKind(known ? t : "Other");
		setCustom(known ? "" : t);
		setBranchId(customer?.branch ?? current.id);
		setDoc(customer?.idDoc ?? "");
		setDocUri("");
		setErrors({});
	});

	const rule = kind ? ID_RULES[kind] : null;
	const patch = (p: Partial<CustomerInput>) => { setF((x) => ({ ...x, ...p })); clear(...Object.keys(p)); };

	// The ID proof can be photographed right here, chosen from the gallery, or picked as a PDF / file.
	const attach = (name: string, uri: string) => { setDoc(name); setDocUri(uri); clear("doc"); };
	const takeIdPhoto = async () => { const p = await takePhoto(); if (p) attach(p.name, p.uri); };
	const pickPhoto = async () => { const p = await chooseFromLibrary(); if (p) attach(p.name, p.uri); };

	const pickFile = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"], copyToCacheDirectory: true });
		if (r.canceled) return;
		if ((r.assets[0].size ?? 0) > MAX_UPLOAD_BYTES) return toast("The file must be 5 MB or smaller");
		attach(r.assets[0].name, r.assets[0].uri);
	};

	const save = () => {
		const e: Record<string, string> = {};
		if (!branchId) e.branch = "Select the branch of the customer";
		if (!f.name.trim()) e.name = "Enter the name";
		if (!f.phone) e.phone = "Enter the phone number";
		else if (!/^[0-9]{10}$/.test(f.phone)) e.phone = "Phone number must be 10 digits";
		else {
			// A phone number belongs to one customer.
			const twin = all.find((x) => x.phone === f.phone && x.id !== customer?.id);
			if (twin) e.phone = `Already registered to ${twin.name} (${twin.code})`;
		}
		if (f.email && !/^[^ @]+@[^ @]+[.][^ @]+$/.test(f.email)) e.email = "Enter a valid email";
		if (!sale) {
			if (!f.address.trim()) e.address = "Enter the customer address";
			const pe = !f.pincode ? "Enter the PIN code" : pinError(f.pincode);
			if (pe) e.pincode = pe;
			if (!kind) e.kind = "Select the ID proof type";
			else {
				if (kind === "Other" && custom.trim().length < 2) e.custom = "Enter the name of the ID proof";
				if (!f.idNo.trim()) e.idNo = "Enter the ID proof number";
				else if (!ID_RULES[kind].re.test(f.idNo)) e.idNo = (kind === "Other" ? custom.trim() || "ID proof" : kind) + ": " + ID_RULES[kind].hint;
			}
			if (!doc) e.doc = "Attach the ID proof document";
		}
		setErrors(e);
		const bad = Object.keys(e).length;
		if (bad) return toast(bad === 1 ? "Please fix the highlighted field" : "Please fill the " + bad + " highlighted fields");
		const idType = kind === "Other" ? custom.trim() : kind;
		const clean = { ...f, name: toTitleCase(f.name.trim()), email: f.email.trim(), city: toTitleCase(f.city.trim()), address: f.address.trim(), idType: sale ? "" : idType, idNo: sale ? "" : f.idNo.trim(), idDoc: sale ? undefined : doc };
		// The server decides the customer's number and code; the list is reloaded from it once it has saved.
		const c: Customer = customer
			? { ...customer, ...clean, branch: branchId }
			: { id: "new", code: "", type: sale ? "sale" : "rental", branch: branchId, since: TODAY, createdBy: cfg.user, notes: [], ...clean };
		if (customer) dispatch(updateCustomer(c));
		else dispatch(addCustomer({ ...c, id: "c" + (total + 1), code: "..." }));
		customerSaveOnServer(c, !customer, docUri || undefined);
		onClose();
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save" block onPress={save} />
				</>
			} visible={visible} title={customer ? "Edit customer" : sale ? "Add sale customer" : "Add customer"} onClose={onClose}>
			<SelectField label="Branch" req error={errors.branch} disabled={!scope.all} value={branchId} onChange={(v) => { setBranchId(v); clear("branch"); }} options={branches.map((b) => [b.id, b.name])} />
			<TextField label="Name" req error={errors.name} value={f.name} autoCapitalize="words" onChange={(v) => patch({ name: toTitleCase(v) })} />
			<TextField label="Phone" req error={errors.phone} keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={f.phone} onChange={(v) => patch({ phone: v.replace(/\D/g, "") })} />
			{sale ? null : (
				<>
					<TextField label="Email" error={errors.email} keyboard="email-address" placeholder="name@example.com" value={f.email} onChange={(v) => patch({ email: v })} />
					<TextField label="City" value={f.city} onChange={(v) => patch({ city: toTitleCase(v) })} />
					<TextField label="Address" req error={errors.address} multiline value={f.address} onChange={(v) => patch({ address: v })} />
					<TextField label="PIN code" req error={errors.pincode} keyboard="number-pad" maxLength={6} placeholder="6-digit PIN code" value={f.pincode ?? ""} onChange={(v) => patch({ pincode: cleanPin(v) })} />
					<AppText weight="bold">ID proof</AppText>
					<SelectField label="ID proof type" req error={errors.kind} value={kind} placeholder="Select ID proof type" options={Object.keys(ID_RULES).map((k) => [k, k === "Other" ? "Other (add your own)" : k])} onChange={(v) => { setKind(v); clear("kind", "custom"); patch({ idNo: "" }); }} />
					{kind === "Other" ? <TextField label="Custom ID proof type" req error={errors.custom} value={custom} maxLength={30} placeholder="e.g. Driving licence" onChange={(v) => { setCustom(v); clear("custom"); }} /> : null}
					<TextField label="ID proof number" req error={errors.idNo} value={f.idNo} disabled={!kind} placeholder={rule?.ph} maxLength={rule?.len ?? 20} autoCapitalize="characters" hint={rule ? rule.hint : "Select the ID proof type first"} onChange={(v) => patch({ idNo: rule ? (rule.digits ? v.replace(/\D/g, "") : v.toUpperCase()).slice(0, rule.len) : v })} />
					<AppText size="sm" weight="semibold" color="muted">ID proof document <AppText size="sm" weight="semibold" style={{ color: colors.danger }}>*</AppText></AppText>
					{doc ? <AppText size="sm">{doc}</AppText> : <AppText size="sm" color="muted">Image or PDF, up to 5 MB.</AppText>}
					{errors.doc ? <AppText size="xs" color="danger" accessibilityRole="alert">{errors.doc}</AppText> : null}
					<Button label="Take photo" icon="plus" variant="ghost" onPress={() => void takeIdPhoto()} />
					<Button label="Choose from gallery" icon="plus" variant="ghost" onPress={() => void pickPhoto()} />
					<Button label="Choose a PDF or file" icon="plus" variant="ghost" onPress={pickFile} />
				</>
			)}
		</Sheet>
	);
}
