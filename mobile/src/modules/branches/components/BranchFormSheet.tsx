import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { branchRenamed } from "@/modules/transfers/store/transferSlice";
import { saveBranch } from "../store/branchSlice";
import type { Branch } from "../types/branch.types";

interface Props {
	visible: boolean;
	branch?: Branch;
	onClose: () => void;
}

const blank = { name: "", code: "", city: "", phone: "", email: "", gst: "", dep: "yes", pct: "20", address: "" };

export function BranchFormSheet({ visible, branch, onClose }: Props) {
	const dispatch = useAppDispatch();
	const all = useAppSelector((s) => s.branches.branches);
	const count = all.length;
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => {
		setF(branch ? { name: branch.name, code: branch.code, city: branch.city, phone: branch.phone, email: branch.email, gst: branch.gst, dep: branch.deposit ? "yes" : "no", pct: String(branch.depositPct), address: branch.address } : blank);
	});
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		const code = f.code.trim().toUpperCase();
		if (!f.name.trim()) return toast("Enter the branch name");
		if (!code) return toast("Enter the branch code");
		if (all.some((b) => b.id !== branch?.id && b.code.toUpperCase() === code)) return toast("This branch code is already used by another branch");
		if (!f.address.trim()) return toast("Enter the address, it is printed on the invoice");
		if (!/^\d{10}$/.test(f.phone)) return toast("The contact number must be 10 digits");
		if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return toast("Enter a valid email address");
		if (f.gst.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(f.gst.trim().toUpperCase())) return toast("Enter a valid 15-character GSTIN, for example 29ABCDE1234F1Z5");
		if (f.dep === "yes" && !(Number(f.pct) >= 1 && Number(f.pct) <= 100)) return toast("The deposit must be between 1 and 100 percent");
		dispatch(saveBranch({ id: branch?.id ?? "b" + (count + 1), prefix: branch?.prefix ?? "UC" + code[0], name: f.name.trim(), code, city: f.city, phone: f.phone, email: f.email, gst: f.gst.trim().toUpperCase(), deposit: f.dep === "yes", depositPct: +f.pct || 0, address: f.address }));
		if (branch && branch.name !== f.name.trim()) dispatch(branchRenamed({ from: branch.name, to: f.name.trim() }));
		onClose();
		toast("Branch saved");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save" block onPress={save} />
				</>
			} visible={visible} title={branch ? "Edit branch" : "Add branch"} onClose={onClose}>
			<TextField label="Branch name" req value={f.name} onChange={p("name")} />
			<TextField label="Branch code" req autoCapitalize="characters" value={f.code} onChange={p("code")} />
			<TextField label="City" value={f.city} onChange={p("city")} />
			<TextField label="Contact number" req keyboard="phone-pad" maxLength={10} value={f.phone} onChange={(v) => p("phone")(v.replace(/\D/g, ""))} />
			<TextField label="Email" keyboard="email-address" value={f.email} onChange={p("email")} />
			<TextField label="Tax / GST ID" autoCapitalize="characters" value={f.gst} onChange={p("gst")} />
			<SelectField label="Security deposit" value={f.dep} onChange={p("dep")} options={[["yes", "On"], ["no", "Off"]]} />
			{f.dep === "yes" ? <TextField label="Deposit (% of rent)" keyboard="decimal-pad" value={f.pct} onChange={p("pct")} /> : null}
			<TextField label="Address" req multiline value={f.address} onChange={p("address")} />
		</Sheet>
	);
}
