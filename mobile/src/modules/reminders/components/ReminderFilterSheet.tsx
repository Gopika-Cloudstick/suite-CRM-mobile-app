import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";

export interface ReminderFilters {
	status: string;
	type: string;
	channel: string;
	from: string;
	to: string;
}
export const noReminderFilters: ReminderFilters = { status: "", type: "", channel: "", from: "", to: "" };
export const reminderFilterCount = (f: ReminderFilters) => Object.values(f).filter(Boolean).length;

const STATUSES: [string, string][] = [["pending", "Pending"], ["sent", "Sent"], ["skipped", "Skipped"], ["failed", "Failed"]];
const TYPES: [string, string][] = [["pickup", "Pickup"], ["return_due", "Return due"], ["overdue", "Overdue"], ["follow_up", "Follow up"]];
const CHANNELS: [string, string][] = [["whatsapp", "WhatsApp"], ["email", "Email"]];

interface Props {
	visible: boolean;
	value: ReminderFilters;
	onClose: () => void;
	onApply: (f: ReminderFilters) => void;
}

// Status, type, channel and date range live in one sheet that opens from a single Filters button, so the page is just the list.
export function ReminderFilterSheet({ visible, value, onClose, onApply }: Props) {
	const [f, setF] = useState(value);
	useOnOpen(visible, () => setF(value));

	return (
		<Sheet
			visible={visible}
			title="Filter reminders"
			onClose={onClose}
			footer={
				<Row>
					<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(noReminderFilters); onClose(); }} />
					<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
				</Row>
			}
		>
			<SelectField label="Status" value={f.status} onChange={(v) => setF((p) => ({ ...p, status: v }))} placeholder="All statuses" options={STATUSES} />
			<SelectField label="Type" value={f.type} onChange={(v) => setF((p) => ({ ...p, type: v }))} placeholder="All types" options={TYPES} />
			<SelectField label="Channel" value={f.channel} onChange={(v) => setF((p) => ({ ...p, channel: v }))} placeholder="All channels" options={CHANNELS} />
			<DateField label="From date" max={f.to || undefined} value={f.from} onChange={(v) => setF((p) => ({ ...p, from: v }))} />
			<DateField label="To date" min={f.from || undefined} value={f.to} onChange={(v) => setF((p) => ({ ...p, to: v }))} />
		</Sheet>
	);
}
