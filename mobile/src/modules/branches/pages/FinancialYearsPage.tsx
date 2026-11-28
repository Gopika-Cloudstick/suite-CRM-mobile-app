import { useState } from "react";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { DateField, TextField } from "@/common/components/ui/Fields";
import { ListItem } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addYear } from "../store/branchSlice";

export default function FinancialYearsPage() {
	const dispatch = useAppDispatch();
	const years = useAppSelector((s) => s.branches.years);
	const [form, setForm] = useState(false);
	const [f, setF] = useState({ label: "", start: "", end: "" });
	useOnOpen(form, () => { setF({ label: "", start: "", end: "" }); });

	const save = () => {
		if (!f.label || !f.start || !f.end) return toast("Fill in every field");
		if (f.end <= f.start) return toast("End date must be after the start date");
		dispatch(addYear({ id: "f" + Date.now(), label: f.label, start: f.start, end: f.end, locked: false }));
		setForm(false);
	};

	return (
		<>
			<Screen
				title="Financial Year"
				fab={{ label: "Add year", onPress: () => setForm(true) }}
				list={{ data: years, keyOf: (y) => y.id, render: (y) => <ListItem title={y.label} subtitle={`${dfmt(y.start)} → ${dfmt(y.end)}`} right={<Pill label={y.locked ? "Locked" : "Open"} color={y.locked ? "statusRetired" : "success"} />} /> }}
			/>
			<Sheet footer={
					<>
						<Button label="Save" block onPress={save} />
					</>
				} visible={form} title="Add financial year" onClose={() => setForm(false)}>
				<TextField label="Label" req placeholder="2027-28" value={f.label} onChange={(v) => setF({ ...f, label: v })} />
				<DateField label="Start date" req value={f.start} onChange={(v) => setF({ ...f, start: v })} />
				<DateField label="End date" req value={f.end} onChange={(v) => setF({ ...f, end: v })} />
			</Sheet>
		</>
	);
}
