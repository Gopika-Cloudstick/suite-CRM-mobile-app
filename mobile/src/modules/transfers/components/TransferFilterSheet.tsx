import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { FILTER_STATUS_OPTIONS } from "../utils/transferUi";

export interface TransferFilters {
	type: string;
	/** A status, or "due_today" / "overdue". */
	status: string;
	branch: string;
	from: string;
	to: string;
}

export const NO_TRANSFER_FILTERS: TransferFilters = { type: "", status: "", branch: "", from: "", to: "" };
export const transferFiltersCount = (f: TransferFilters) => [f.type, f.status, f.branch, f.from, f.to].filter(Boolean).length;

interface Props {
	visible: boolean;
	value: TransferFilters;
	/** The branches to choose from; empty for someone who works in one branch only. */
	branches: [string, string][];
	onClose: () => void;
	onApply: (f: TransferFilters) => void;
}

export function TransferFilterSheet({ visible, value, branches, onClose, onApply }: Props) {
	const scope = useScope();
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	const set = <K extends keyof TransferFilters>(k: K, v: TransferFilters[K]) => setF((x) => ({ ...x, [k]: v }));
	return (
		<Sheet
			visible={visible}
			title="Filter transfers"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(NO_TRANSFER_FILTERS); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			<SelectField label="Status" value={f.status} onChange={(v) => set("status", v)} options={FILTER_STATUS_OPTIONS} placeholder="All statuses" />
			<SelectField label="Type" value={f.type} onChange={(v) => set("type", v)} options={[["temporary", "Temporary"], ["permanent", "Permanent"]]} placeholder="All types" />
			{scope.all && branches.length ? <SelectField label="Branch" value={f.branch} onChange={(v) => set("branch", v)} options={branches} placeholder="All branches" /> : null}
			<DateField label="Transferred from" max={f.to || undefined} value={f.from} onChange={(v) => set("from", v)} />
			<DateField label="Transferred to" min={f.from || undefined} value={f.to} onChange={(v) => set("to", v)} />
		</Sheet>
	);
}
