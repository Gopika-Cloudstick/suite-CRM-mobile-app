import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { saveBranch } from "../store/branchSlice";
import type { Branch } from "../types/branch.types";

interface Props {
	visible: boolean;
	branch?: Branch;
	onClose: () => void;
}

const blank = { name: "", code: "", city: "", phone: "", email: "", gst: "", dep: "yes", pct: "20", manager: "", address: "" };

export function BranchFormSheet({ visible, branch, onClose }: Props) {
	const dispatch = useAppDispatch();
	const count = useAppSelector((s) => s.branches.branches.length);
	const staff = useAppSelector((s) => s.staff.staff);
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => {
		setF(branch ? { name: branch.name, code: branch.code, city: branch.city, phone: branch.phone, email: branch.email, gst: branch.gst, dep: branch.deposit ? "yes" : "no", pct: String(branch.depositPct), manager: branch.manager, address: branch.address } : blank);
	});
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		if (!f.name.trim() || !f.code.trim()) return toast("Branch name and code are required");
		dispatch(saveBranch({ id: branch?.id ?? "b" + (count + 1), prefix: branch?.prefix ?? "UC" + f.code[0].toUpperCase(), name: f.name, code: f.code.toUpperCase(), city: f.city, phone: f.phone, email: f.email, gst: f.gst, deposit: f.dep === "yes", depositPct: +f.pct || 0, manager: f.manager, address: f.address }));
		onClose();
		toast("Branch saved");
	};

	return (
		<Sheet visible={visible} title={branch ? "Edit branch" : "Add branch"} onClose={onClose}>
			<TextField label="Branch name" req value={f.name} onChange={p("name")} />
			<TextField label="Branch code" req autoCapitalize="characters" value={f.code} onChange={p("code")} />
			<TextField label="City" value={f.city} onChange={p("city")} />
			<TextField label="Contact number" keyboard="phone-pad" maxLength={10} value={f.phone} onChange={(v) => p("phone")(v.replace(/\D/g, ""))} />
			<TextField label="Email" keyboard="email-address" value={f.email} onChange={p("email")} />
			<TextField label="Tax / GST ID" autoCapitalize="characters" value={f.gst} onChange={p("gst")} />
			<SelectField label="Security deposit" value={f.dep} onChange={p("dep")} options={[["yes", "On"], ["no", "Off"]]} />
			{f.dep === "yes" ? <TextField label="Deposit (% of rent)" keyboard="decimal-pad" value={f.pct} onChange={p("pct")} /> : null}
			<SelectField label="Branch manager" value={f.manager} onChange={p("manager")} options={staff.map((s) => [s.name, s.name])} placeholder="Select manager" />
			<TextField label="Address" multiline value={f.address} onChange={p("address")} />
			<Button label="Save" block onPress={save} />
		</Sheet>
	);
}
