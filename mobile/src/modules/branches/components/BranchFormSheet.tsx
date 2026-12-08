import { branchSaveOnServer } from "@/common/api/writes";
import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";

import { useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import type { Branch } from "../types/branch.types";

interface Props {
	visible: boolean;
	branch?: Branch;
	onClose: () => void;
}

const blank = { name: "", code: "", city: "", phone: "", email: "", gst: "", dep: "yes", pct: "20", address: "", test: "no" };

export function BranchFormSheet({ visible, branch, onClose }: Props) {
	const all = useAppSelector((s) => s.branches.branches);
	const cfg = useAppSelector((s) => s.settings);
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => {
		setF(branch ? { name: branch.name, code: branch.code, city: branch.city, phone: branch.phone, email: branch.email, gst: branch.gst, dep: branch.deposit ? "yes" : "no", pct: branch.deposit ? String(branch.depositPct) : "", address: branch.address, test: branch.test ? "yes" : "no" } : { ...blank, dep: cfg.deposit ? "yes" : "no", pct: cfg.deposit ? String(cfg.depositPct || "") : "" });
	});
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const { errors, check } = useFormErrors(() => {
		const code = f.code.trim().toUpperCase();
		const e: Record<string, string> = {};
		if (!f.name.trim()) e.name = "Enter the branch name";
		if (!code) e.code = "Enter the branch code";
		else if (all.some((b) => b.id !== branch?.id && b.code.toUpperCase() === code)) e.code = "This code is already used by another branch";
		if (!f.address.trim()) e.address = "Enter the address, it is printed on the invoice";
		if (!/^\d{10}$/.test(f.phone)) e.phone = "The contact number must be 10 digits";
		if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address";
		if (f.gst.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(f.gst.trim().toUpperCase())) e.gst = "Enter a valid 15-character GSTIN, e.g. 29ABCDE1234F1Z5";
		if (f.dep === "yes" && !(Number(f.pct) >= 1 && Number(f.pct) <= 100)) e.pct = "Must be between 1 and 100 percent";
		return e;
	}, visible);
	const save = () => {
		const code = f.code.trim().toUpperCase();
		if (!check()) return;
		void branchSaveOnServer({ name: f.name.trim(), code, city: f.city, phone: f.phone, email: f.email, gst: f.gst.trim().toUpperCase(), deposit: f.dep === "yes", depositPct: f.dep === "yes" ? +f.pct || 0 : 0, address: f.address.trim(), test: f.test === "yes" }, branch?.id).then((ok) => { if (ok) onClose(); });
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save" block onPress={save} />
				</>
			} visible={visible} title={branch ? "Edit branch" : "Add branch"} onClose={onClose}>
			<TextField label="Branch name" req error={errors.name} value={f.name} onChange={p("name")} />
			<TextField label="Branch code" req error={errors.code} autoCapitalize="characters" placeholder="Unique, e.g. TCR-01" value={f.code} onChange={(v) => p("code")(v.toUpperCase())} />
			<TextField label="City" value={f.city} onChange={p("city")} />
			<TextField label="Contact number" req error={errors.phone} keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={f.phone} onChange={(v) => p("phone")(v.replace(/\D/g, ""))} />
			<TextField label="Email" error={errors.email} keyboard="email-address" placeholder="name@example.com" value={f.email} onChange={p("email")} />
			<TextField label="Tax / GST ID" error={errors.gst} autoCapitalize="characters" maxLength={15} placeholder="15-character GSTIN (optional)" value={f.gst} onChange={(v) => p("gst")(v.toUpperCase())} />
			<SelectField label="Security deposit" value={f.dep} onChange={p("dep")} options={[["no", "Not collected"], ["yes", "Collected on rentals"]]} />
			{f.dep === "yes" ? <TextField label="Deposit (% of rent)" req error={errors.pct} keyboard="decimal-pad" value={f.pct} onChange={p("pct")} /> : null}
			<SelectField label="Branch type" value={f.test} onChange={p("test")} options={[["no", "Live branch"], ["yes", "Test branch: practice data, kept out of reports and totals"]]} />
			<TextField label="Address" req error={errors.address} multiline value={f.address} onChange={p("address")} />
		</Sheet>
	);
}
