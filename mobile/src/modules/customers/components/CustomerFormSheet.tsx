import { useState } from "react";
import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { AppText } from "@/common/components/ui/AppText";
import { ID_RULES, TODAY } from "@/common/config/appConfig";
import { useBranch, useScope } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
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

const blank: CustomerInput = { name: "", phone: "", email: "", city: "", address: "", idType: "", idNo: "" };

export function CustomerFormSheet({ visible, customer, sale, onClose }: Props) {
	const dispatch = useAppDispatch();
	const total = useAppSelector((s) => s.customers.customers.length);
	const branches = useAppSelector((s) => s.branches.branches);
	const current = useBranch();
	const scope = useScope();
	const [f, setF] = useState<CustomerInput>(blank);
	const [branchId, setBranchId] = useState(current.id);
	const [doc, setDoc] = useState("");

	useOnOpen(visible, () => {
		setF(customer ? { name: customer.name, phone: customer.phone, email: customer.email, city: customer.city, address: customer.address, idType: customer.idType, idNo: customer.idNo } : blank);
		setBranchId(current.id);
		setDoc("");
	});

	const rule = f.idType ? ID_RULES[f.idType] : null;
	const patch = (p: Partial<CustomerInput>) => setF((x) => ({ ...x, ...p }));

	const pickPhoto = async () => {
		const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!perm.granted) {
			if (!perm.canAskAgain) Alert.alert("Photo access is off", "Enable photo access in Settings to attach an ID proof photo.", [{ text: "Cancel" }, { text: "Open settings", onPress: () => Linking.openSettings() }]);
			else toast("Photo access is needed to attach an ID proof");
			return;
		}
		const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
		if (!r.canceled) setDoc(r.assets[0].fileName ?? "ID photo");
	};

	const pickFile = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"] });
		if (!r.canceled) setDoc(r.assets[0].name);
	};

	const save = () => {
		if (!f.name.trim()) return toast("Enter the name");
		if (!/^\d{10}$/.test(f.phone)) return toast("Phone number must be 10 digits");
		if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return toast("Enter a valid email");
		if (!sale && !f.idType) return toast("Select the ID proof type");
		if (f.idType && !ID_RULES[f.idType].re.test(f.idNo)) return toast(f.idType + ": " + ID_RULES[f.idType].hint);
		if (customer) dispatch(updateCustomer({ ...customer, ...f }));
		else dispatch(addCustomer({ id: "c" + (total + 1), code: "UC-C" + String(total + 1).padStart(4, "0"), type: sale ? "sale" : "rental", branch: branchId, since: TODAY, notes: [], ...f }));
		onClose();
		toast("Customer saved");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save" block onPress={save} />
				</>
			} visible={visible} title={customer ? "Edit customer" : sale ? "Add sale customer" : "Add customer"} onClose={onClose}>
			<SelectField label="Branch" req disabled={scope.isBound} value={branchId} onChange={setBranchId} options={branches.map((b) => [b.id, b.name])} />
			<TextField label="Name" req value={f.name} autoCapitalize="words" onChange={(v) => patch({ name: v })} />
			<TextField label="Phone" req keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={f.phone} onChange={(v) => patch({ phone: v.replace(/\D/g, "") })} />
			{sale ? null : (
				<>
					<TextField label="Email" keyboard="email-address" placeholder="name@example.com" value={f.email} onChange={(v) => patch({ email: v })} />
					<TextField label="City" value={f.city} onChange={(v) => patch({ city: v })} />
					<TextField label="Address" multiline value={f.address} onChange={(v) => patch({ address: v })} />
					<SelectField label="ID proof type" req value={f.idType} placeholder="Select ID proof type" options={Object.keys(ID_RULES).map((k) => [k, k === "Other" ? "Other (add your own)" : k])} onChange={(v) => patch({ idType: v, idNo: "" })} />
					<TextField label="ID proof number" req value={f.idNo} disabled={!f.idType} placeholder={rule?.ph} maxLength={rule?.len ?? 20} autoCapitalize="characters" hint={rule ? rule.hint : "Select the ID proof type first"} onChange={(v) => patch({ idNo: rule ? (rule.digits ? v.replace(/\D/g, "") : v.toUpperCase()).slice(0, rule.len) : v })} />
					<AppText size="sm" weight="semibold" color="muted">ID proof document{doc ? `: ${doc}` : ""}</AppText>
					<Button label="Choose a photo" icon="plus" variant="ghost" onPress={pickPhoto} />
					<Button label="Choose a PDF or file" icon="plus" variant="ghost" onPress={pickFile} />
				</>
			)}
		</Sheet>
	);
}
