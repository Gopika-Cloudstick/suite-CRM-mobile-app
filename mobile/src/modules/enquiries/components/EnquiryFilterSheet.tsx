import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";

export interface EnquiryFilters {
	from: string;
	to: string;
	staff: string;
	branch: string;
	/** "" means every status. */
	status: string;
}

export const ENQUIRY_STATUSES: [string, string][] = [["new", "New"], ["followed_up", "Followed up"], ["interested", "Interested"], ["converted", "Converted"], ["lost", "Lost"], ["cancelled", "Cancelled"]];
export const NO_ENQUIRY_FILTERS: EnquiryFilters = { from: "", to: "", staff: "", branch: "", status: "" };
export const enquiryFiltersActive = (f: EnquiryFilters) => !!(f.from || f.to || f.staff || f.branch || f.status);

interface Props {
	visible: boolean;
	value: EnquiryFilters;
	/** Staff names for a branch ("" = every branch in scope); asked with the branch picked in the sheet. */
	staffFor: (branch: string) => string[];
	/** The branches to choose from; empty for someone who works in one branch only. */
	branches: [string, string][];
	onClose: () => void;
	onApply: (f: EnquiryFilters) => void;
}

export function EnquiryFilterSheet({ visible, value, staffFor, branches, onClose, onApply }: Props) {
	const scope = useScope();
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	return (
		<Sheet footer={
				<>
					<Row>
						<Flex><Button label="Clear" variant="ghost" block onPress={() => { onApply(NO_ENQUIRY_FILTERS); onClose(); }} /></Flex>
						<Flex><Button label="Apply" block onPress={() => { onApply(f); onClose(); }} /></Flex>
					</Row>
				</>
			} visible={visible} title="Filter enquiries" onClose={onClose}>
			{scope.all && branches.length ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF((x) => ({ ...x, branch: v, staff: "" }))} options={branches} placeholder="All branches" /> : null}
			<SelectField label="Status" value={f.status} onChange={(v) => setF((x) => ({ ...x, status: v }))} options={[["", "All statuses"], ...ENQUIRY_STATUSES]} placeholder="All statuses" />
			<DateField label="Received from" max={f.to || undefined} value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
			<DateField label="Received to" min={f.from || undefined} value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} />
			<SelectField label="Handled by" value={f.staff} onChange={(v) => setF((x) => ({ ...x, staff: v }))} options={staffFor(f.branch).map((s) => [s, s])} placeholder="All staff" />
		</Sheet>
	);
}
