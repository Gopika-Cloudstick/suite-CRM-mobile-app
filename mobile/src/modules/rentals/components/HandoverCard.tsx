import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SwitchRow, TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Stack } from "@/common/components/ui/Rows";
import { useCustomers, useUser } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { handoverSaved } from "@/modules/bookings/store/bookingSlice";
import type { Booking } from "@/modules/bookings/types/booking.types";

interface Props {
	booking: Booking;
	kind: "pickup" | "return";
}

export function HandoverCard({ booking: b, kind }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const [f, setF] = useState({ name: "", phone: "", self: true, idOk: false, notes: "" });
	const title = kind === "pickup" ? "Pickup handover" : "Return handover";
	const h = b.handovers.find((x) => x.kind === kind);

	if (h) {
		return (
			<Card title={title}>
				<KvList rows={[[kind === "pickup" ? "Picked up by" : "Returned by", h.name], ["Phone", h.phone], ["Customer", h.self ? "Yes" : "No"], ["ID proof checked", h.idOk ? "Yes" : "No"], ["Recorded by", h.staff]]} />
			</Card>
		);
	}

	const save = () => {
		const phone = f.phone || c.phone;
		if (phone.length !== 10) return toast("Enter a 10-digit phone");
		dispatch(handoverSaved({ id: b.id, handover: { kind, name: f.name || c.name, phone, self: f.self, idOk: f.idOk, notes: f.notes, staff: user } }));
		toast("Handover saved");
	};

	return (
		<Card title={title}>
			<Stack>
				<TextField label={kind === "pickup" ? "Who is collecting" : "Who is returning"} placeholder={c.name} value={f.name} onChange={(v) => setF({ ...f, name: v })} autoCapitalize="words" />
				<TextField label="Phone" keyboard="phone-pad" maxLength={10} placeholder={c.phone} value={f.phone} onChange={(v) => setF({ ...f, phone: v.replace(/\D/g, "") })} />
				<SwitchRow label={kind === "pickup" ? "Collected by the customer" : "Returned by the customer"} value={f.self} onChange={(v) => setF({ ...f, self: v })} />
				<SwitchRow label="ID proof checked" value={f.idOk} onChange={(v) => setF({ ...f, idOk: v })} />
				<TextField label="Notes" multiline value={f.notes} onChange={(v) => setF({ ...f, notes: v })} />
				<Button label="Save handover" variant="ghost" onPress={save} />
			</Stack>
		</Card>
	);
}
