import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { titleCase } from "@/common/utils/format";
import type { ActivityFilters, ActivityOptions } from "../types/activity.types";

export type ActivitySheetValue = Omit<ActivityFilters, "search">;

export const noActivitySheet: ActivitySheetValue = { entity: "", action: "", from: "", to: "" };

/** How many sheet filters are on (the search text is counted by the page). */
export const activityFilterCount = (v: ActivitySheetValue) => Object.values(v).filter(Boolean).length;

const options = (values: string[], all: string): [string, string][] => [["", all], ...values.map((v) => [v, titleCase(v)] as [string, string])];

// The website's filters: section, action and the day it happened between two dates.
export function ActivityFilterSheet({ visible, value, choices, onClose, onApply }: { visible: boolean; value: ActivitySheetValue; choices: ActivityOptions; onClose: () => void; onApply: (v: ActivitySheetValue) => void }) {
	const [f, setF] = useState(value);
	useOnOpen(visible, () => setF(value));
	const set = <K extends keyof ActivitySheetValue>(k: K, v: ActivitySheetValue[K]) => setF((p) => ({ ...p, [k]: v }));
	return (
		<Sheet
			visible={visible}
			title="Filter activity"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(noActivitySheet); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			<SelectField label="Section" value={f.entity} onChange={(v) => set("entity", v)} placeholder="All sections" options={options(choices.entities, "All sections")} />
			<SelectField label="Action" value={f.action} onChange={(v) => set("action", v)} placeholder="All actions" options={options(choices.actions, "All actions")} />
			<DateField label="From" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} />
			<DateField label="To" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} />
		</Sheet>
	);
}
