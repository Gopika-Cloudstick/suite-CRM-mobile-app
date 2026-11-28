import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";

export interface EnquiryFilters {
	from: string;
	to: string;
	staff: string;
}

export const NO_ENQUIRY_FILTERS: EnquiryFilters = { from: "", to: "", staff: "" };
export const enquiryFiltersActive = (f: EnquiryFilters) => !!(f.from || f.to || f.staff);

interface Props {
	visible: boolean;
	value: EnquiryFilters;
	staff: string[];
	onClose: () => void;
	onApply: (f: EnquiryFilters) => void;
}

export function EnquiryFilterSheet({ visible, value, staff, onClose, onApply }: Props) {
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
			<DateField label="Received from" max={f.to || undefined} value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
			<DateField label="Received to" min={f.from || undefined} value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} />
			<SelectField label="Handled by" value={f.staff} onChange={(v) => setF((x) => ({ ...x, staff: v }))} options={staff.map((s) => [s, s])} placeholder="All staff" />
		</Sheet>
	);
}
