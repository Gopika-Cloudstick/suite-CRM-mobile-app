import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES } from "@/common/config/appConfig";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useAppSelector } from "@/store/hooks";

export interface ExpenseFilters {
	from: string;
	to: string;
	branch: string;
	cat: string;
	mode: string;
}

export type ExpenseFilterField = "dates" | "branch" | "category" | "mode";

interface Props {
	visible: boolean;
	value: ExpenseFilters;
	/** The values "Clear" goes back to (the Expenses tab starts on the current month). */
	initial: ExpenseFilters;
	fields: ExpenseFilterField[];
	onClose: () => void;
	onApply: (f: ExpenseFilters) => void;
}

// The same filters as the website, each tab showing the ones it has: the dates, the branch (when the user can see more than
// one), the category and the payment mode.
export function ExpenseFilterSheet({ visible, value, initial, fields, onClose, onApply }: Props) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const categories = useAppSelector((s) => s.expenses.categories);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof ExpenseFilters>(k: K, v: ExpenseFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet
			visible={visible}
			title="Filters"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(initial); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			{fields.includes("dates") ? (
				<>
					<DateField label="From" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} />
					<DateField label="To" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} />
				</>
			) : null}
			{fields.includes("branch") && !scope.isBound ? <SelectField label="Branch" value={f.branch} onChange={(v) => set("branch", v)} placeholder="All branches" options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} /> : null}
			{fields.includes("category") ? <SelectField label="Category" value={f.cat} onChange={(v) => set("cat", v)} placeholder="All categories" options={[["", "All categories"], ...categories.map((c) => [c.name, c.name] as [string, string])]} /> : null}
			{fields.includes("mode") ? <SelectField label="Payment mode" value={f.mode} onChange={(v) => set("mode", v)} placeholder="All payment modes" options={[["", "All payment modes"], ...PAY_MODES]} /> : null}
		</Sheet>
	);
}
