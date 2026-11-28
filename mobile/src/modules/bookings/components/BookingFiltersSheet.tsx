import { useState } from "react";

import { Sheet } from "@/common/components/ui/Sheet";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, SwitchGroup, SwitchRow } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { useSalesStaff } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { defaultFilters } from "../store/bookingSlice";
import type { BookingFilters } from "../types/booking.types";

interface Props {
	visible: boolean;
	value: BookingFilters;
	onClose: () => void;
	onApply: (f: BookingFilters) => void;
}

export function BookingFiltersSheet({ visible, value, onClose, onApply }: Props) {
	const staff = useSalesStaff();
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	const set = <K extends keyof BookingFilters>(k: K, v: BookingFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet footer={
				<>
					<Row>
						<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(defaultFilters); onClose(); }} />
						<Button label="Apply" flex={1} onPress={() => { onApply(f); onClose(); }} />
					</Row>
				</>
			} visible={visible} title="Filters" onClose={onClose}>
			<SelectField label="Payment status" value={f.pay} onChange={(v) => set("pay", v)} options={[["paid", "Paid"], ["partial", "Partial"], ["pending", "Pending"]]} placeholder="All payments" />
			<SelectField label="Staff" value={f.staff} onChange={(v) => set("staff", v)} options={staff.map((s) => [s.name, s.name])} placeholder="All staff" />
			<SelectField label="Date by" value={f.dateBy} onChange={(v) => set("dateBy", v as BookingFilters["dateBy"])} options={[["booking", "Booking date"], ["pickup", "Pickup date"], ["return", "Return date"], ["billing", "Billing date"]]} />
			<DateField label="From" value={f.from} onChange={(v) => set("from", v)} />
			<DateField label="To" value={f.to} onChange={(v) => set("to", v)} />
			<SelectField label="Sort by" value={f.sort} onChange={(v) => set("sort", v as BookingFilters["sort"])} options={[["day", "Pickup day, grouped"], ["newest", "Newest first"], ["pickup_asc", "Pickup date, earliest first"], ["pickup_desc", "Pickup date, latest first"], ["customer", "Customer name, A to Z"]]} />
			<SwitchGroup>
			<SwitchRow label="Bulk only" value={f.bulk} onChange={(v) => set("bulk", v)} />
			<SwitchRow label="Overdue" value={f.overdue} onChange={(v) => set("overdue", v)} />
			<SwitchRow label="Pending returns" value={f.pending} onChange={(v) => set("pending", v)} />
			</SwitchGroup>
		</Sheet>
	);
}
