import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, SwitchRow } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES } from "@/common/config/appConfig";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useAppSelector } from "@/store/hooks";
import { noInvoiceFilters, type InvoiceFilters } from "../utils/invoiceFilters";

const INVOICE_STATUSES: [string, string][] = [["active", "Active"], ["cancelled", "Cancelled"], ["closed", "Closed"], ["changed", "Changed"]];

interface Props {
	visible: boolean;
	value: InvoiceFilters;
	onApply: (f: InvoiceFilters) => void;
	onClose: () => void;
}

export function InvoiceFilterSheet({ visible, value, onApply, onClose }: Props) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState<InvoiceFilters>(value);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof InvoiceFilters>(k: K, v: InvoiceFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet
			visible={visible}
			title="Filter invoices"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(noInvoiceFilters); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			<SelectField label="Status" value={f.status} onChange={(v) => set("status", v)} placeholder="All statuses" options={INVOICE_STATUSES} />
			<SelectField label="Payment mode" value={f.mode} onChange={(v) => set("mode", v)} placeholder="Any payment mode" options={PAY_MODES} />
			{scope.isBound ? null : <SelectField label="Branch" value={f.branch} onChange={(v) => set("branch", v)} placeholder="All branches" options={branches.map((b) => [b.id, b.name] as [string, string])} />}
			<DateField label="From" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} />
			<DateField label="To" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} />
			<SwitchRow label="Pending balance only" value={f.pending} onChange={(v) => set("pending", v)} />
		</Sheet>
	);
}
