import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, SwitchRow } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useAppSelector } from "@/store/hooks";
import { noCustomerFilters, setCustomerFilters, useCustomerFilters, type CustomerFilters } from "../utils/customersUi";

interface Props {
	visible: boolean;
	/** The rental list can also be limited to customers who owe money. */
	rental: boolean;
	onClose: () => void;
}

// The same filters as the website: branch (when the user can see more than one), the day the customer was registered
// between two dates, and pending payments.
export function CustomersFilterSheet({ visible, rental, onClose }: Props) {
	const value = useCustomerFilters();
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState<CustomerFilters>(value);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof CustomerFilters>(k: K, v: CustomerFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet
			visible={visible}
			title="Filter customers"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { setCustomerFilters(noCustomerFilters); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { setCustomerFilters(f); onClose(); }} />
				</Row>
			}
		>
			{scope.isBound ? null : <SelectField label="Branch" value={f.branch} onChange={(v) => set("branch", v)} placeholder="All branches" options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} />}
			<DateField label="Registered from" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} />
			<DateField label="Registered to" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} />
			{rental ? <SwitchRow label="Pending payments only" value={f.pending} onChange={(v) => set("pending", v)} /> : null}
		</Sheet>
	);
}
