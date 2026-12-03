import { useState } from "react";
import { View } from "react-native";

import { Sheet } from "@/common/components/ui/Sheet";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, SwitchGroup, SwitchRow } from "@/common/components/ui/Fields";
import { Row } from "@/common/components/ui/Rows";
import { useScope, useSalesStaff } from "@/common/hooks/useLookups";
import { useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { defaultFilters } from "../store/bookingSlice";
import type { BookingFilters } from "../types/booking.types";

interface Props {
	visible: boolean;
	value: BookingFilters;
	status?: string;
	onStatus?: (s: string) => void;
	onClose: () => void;
	onApply: (f: BookingFilters) => void;
}

export function BookingFiltersSheet({ visible, value, status = "all", onStatus, onClose, onApply }: Props) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const staff = useSalesStaff();
	const [f, setF] = useState(value);
	const [st, setSt] = useState(status);
	useOnOpen(visible, () => { setF(value); setSt(status); });
	const set = <K extends keyof BookingFilters>(k: K, v: BookingFilters[K]) => setF((p) => ({ ...p, [k]: v }));

	return (
		<Sheet footer={
				<>
					<Row>
						<Button label="Clear" variant="ghost" flex={1} onPress={() => { onApply(defaultFilters); onStatus?.("all"); onClose(); }} />
						<Button label="Apply" flex={1} onPress={() => { onApply(f); onStatus?.(st); onClose(); }} />
					</Row>
				</>
			} visible={visible} title="Filters" onClose={onClose}>
			{onStatus ? <SelectField label="Status" value={st === "all" ? "" : st} onChange={(v) => setSt(v || "all")} options={[["active", "Active (booked, ready, delivered)"], ["booked", "Booked"], ["ready_to_deliver", "Ready to deliver"], ["delivered", "Delivered"], ["returned", "Returned"], ["cancelled", "Cancelled"], ["overdue", "Overdue"]]} placeholder="All bookings" /> : null}
			{scope.all ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF((p) => ({ ...p, branch: v, staff: "" }))} options={branches.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
			<SelectField label="Payment status" value={f.pay} onChange={(v) => set("pay", v)} options={[["paid", "Paid"], ["partial", "Partial"], ["pending", "Pending"]]} placeholder="All payments" />
			<SelectField label="Staff" value={f.staff} onChange={(v) => set("staff", v)} options={staff.filter((s) => !f.branch || s.branch === f.branch).map((s) => [s.name, s.name])} placeholder="All staff" />
			<SelectField label="Date by" value={f.dateBy} onChange={(v) => set("dateBy", v as BookingFilters["dateBy"])} options={[["booking", "Booking date"], ["pickup", "Pickup date"], ["return", "Return date"], ["billing", "Billing date"]]} />
			{/* A range can never run backwards: From stops at To, and To starts at From. */}
			<View style={{ flexDirection: "row", gap: 12 }}>
				<View style={{ flex: 1 }}><DateField label="From" value={f.from} max={f.to || undefined} onChange={(v) => set("from", v)} /></View>
				<View style={{ flex: 1 }}><DateField label="To" value={f.to} min={f.from || undefined} onChange={(v) => set("to", v)} /></View>
			</View>
			<SelectField label="Sort by" value={f.sort} onChange={(v) => set("sort", v as BookingFilters["sort"])} options={[["day", "Pickup day, grouped"], ["newest", "Booking date, newest first"], ["oldest", "Booking date, oldest first"], ["pickup_asc", "Pickup date, earliest first"], ["pickup_desc", "Pickup date, latest first"], ["billing_new", "Billing date, newest first"], ["billing_old", "Billing date, oldest first"], ["customer", "Customer name, A to Z"], ["customer_desc", "Customer name, Z to A"], ["phone_asc", "Phone, low to high"], ["phone_desc", "Phone, high to low"]]} />
			<SwitchGroup>
			<SwitchRow label="Bulk only" value={f.bulk} onChange={(v) => setF((p) => ({ ...p, bulk: v, overdue: false, pending: false }))} />
			<SwitchRow label="Overdue" value={f.overdue} onChange={(v) => setF((p) => ({ ...p, overdue: v, bulk: false, pending: false }))} />
			<SwitchRow label="Pending returns" value={f.pending} onChange={(v) => setF((p) => ({ ...p, pending: v, bulk: false, overdue: false }))} />
			</SwitchGroup>
		</Sheet>
	);
}
