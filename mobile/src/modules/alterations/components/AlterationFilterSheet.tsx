import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useSalesStaff, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useAppSelector } from "@/store/hooks";

export interface AlterationFilters {
	tailor: string;
	branch: string;
	from: string;
	to: string;
}
export const noAlterationFilters: AlterationFilters = { tailor: "", branch: "", from: "", to: "" };
export const alterationFilterCount = (f: AlterationFilters) => Object.values(f).filter(Boolean).length;

interface Props {
	visible: boolean;
	value: AlterationFilters;
	onClose: () => void;
	onApply: (f: AlterationFilters) => void;
}

// The website's alteration filters: tailor, branch (when the user can see more than one) and the expected date between two days.
export function AlterationFilterSheet({ visible, value, onClose, onApply }: Props) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState(value);
	const tailors = useSalesStaff("Tailor", f.branch || undefined);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof AlterationFilters>(k: K, v: AlterationFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet
			visible={visible}
			title="Filter alterations"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(noAlterationFilters); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			<SelectField label="Tailor" value={f.tailor} onChange={(v) => set("tailor", v)} placeholder="All tailors" options={[["", "All tailors"], ...tailors.map((t) => [t.name, t.name] as [string, string])]} />
			{scope.isBound ? null : <SelectField label="Branch" value={f.branch} onChange={(v) => setF((p) => ({ ...p, branch: v, tailor: "" }))} placeholder="All branches" options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} />}
			<DateField label="Expected from" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} />
			<DateField label="Expected to" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} />
		</Sheet>
	);
}
