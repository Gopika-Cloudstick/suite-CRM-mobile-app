import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useAppSelector } from "@/store/hooks";
import type { LocationReport, LocationSort } from "../types/location.types";

export interface LocationSheetValue {
	branch_id: string;
	from_date: string;
	to_date: string;
	sort: LocationSort;
	/** Which pincodes the Excel / PDF download holds (not a filter of the list on screen). */
	report: LocationReport;
}

export const noLocationSheet: LocationSheetValue = { branch_id: "", from_date: "", to_date: "", sort: "desc", report: "all" };

interface Props {
	visible: boolean;
	value: LocationSheetValue;
	/** Only the pincode list is ordered and has report downloads; the customers of one pincode have neither. */
	pincodeList?: boolean;
	onClose: () => void;
	onApply: (v: LocationSheetValue) => void;
}

// The website's filters: branch (only for someone who can see more than one), the day the customer registered between two dates, the order and the report to download.
export function LocationFilterSheet({ visible, value, pincodeList, onClose, onApply }: Props) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof LocationSheetValue>(k: K, v: LocationSheetValue[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet
			visible={visible}
			title="Filter locations"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply({ ...noLocationSheet, report: f.report }); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			{scope.all ? <SelectField label="Branch" value={f.branch_id} onChange={(v) => set("branch_id", v)} placeholder="All branches" options={[["", "All branches"], ...branches.map((b) => [b.id, b.name] as [string, string])]} /> : null}
			{pincodeList ? <SelectField label="Sort by customer count" value={f.sort} onChange={(v) => set("sort", v === "asc" ? "asc" : "desc")} options={[["desc", "Most customers first"], ["asc", "Fewest customers first"]]} /> : null}
			<DateField label="Registered from" value={f.from_date} max={f.to_date || undefined} onChange={(v) => set("from_date", v)} />
			<DateField label="Registered to" value={f.to_date} min={f.from_date || undefined} onChange={(v) => set("to_date", v)} />
			{pincodeList ? <SelectField label="Report to download" value={f.report} onChange={(v) => set("report", v === "highest" || v === "lowest" ? v : "all")} options={[["all", "All pincodes"], ["highest", "Top 10 locations"], ["lowest", "Bottom 10 locations"]]} /> : null}
		</Sheet>
	);
}

/** How many filters are on (the search text counts, the sort order and the report do not). */
export const locationFilterCount = (v: LocationSheetValue, search: string) => [search, v.branch_id, v.from_date, v.to_date].filter(Boolean).length;
