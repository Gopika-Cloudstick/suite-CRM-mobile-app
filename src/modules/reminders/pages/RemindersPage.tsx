import { useState } from "react";
import { Linking, View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Row } from "@/common/components/ui/Rows";
import { useBookings, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setReminderStatus } from "../store/reminderSlice";

export default function RemindersPage() {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const reminders = useAppSelector((s) => s.reminders.reminders);
	const [status, setStatus] = useState("");
	const [type, setType] = useState("");

	const rows = reminders.filter((r) => (!status || r.status === status) && (!type || r.type === type));

	const send = (id: string, booking: string, msg: string) => {
		const b = bookings.find((x) => x.id === booking);
		const phone = customers.find((c) => c.id === b?.cust)?.phone;
		dispatch(setReminderStatus({ id, status: "sent" }));
		if (phone) Linking.openURL(`https://wa.me/${cfg.countryCode}${phone}?text=${encodeURIComponent(msg)}`).catch(() => toast("WhatsApp is not available"));
		toast("Marked as sent");
	};

	return (
		<Screen
			title="Reminders"
			list={{
				data: rows,
				keyOf: (r) => r.id,
				render: (r) => (
					<Card style={{ marginTop: 0, gap: 8 }}>
						<Row gap={8}>
							<AppText weight="bold" style={{ flex: 1 }}>{titleCase(r.type)}</AppText>
							<Pill label={titleCase(r.channel)} color="statusBooked" />
							<Badge status={r.status} />
						</Row>
						<AppText size="sm" color="muted">{r.booking} · {r.to} · {dfmt(r.on)}</AppText>
						<AppText size="sm">{r.msg}</AppText>
						{r.status === "pending" || r.status === "failed" ? (
							<Row>
								<Button label="Send on WhatsApp" icon="chat" size="sm" flex={1} onPress={() => send(r.id, r.booking, r.msg)} />
								<Button label="Skip" variant="ghost" size="sm" flex={1} onPress={() => dispatch(setReminderStatus({ id: r.id, status: "skipped" }))} />
							</Row>
						) : null}
					</Card>
				),
				empty: <Empty text="No reminders found" />
			}}
		>
			<View style={{ gap: 8, marginBottom: 12 }}>
				<ChipRow value={status} onChange={setStatus} options={[["", "All statuses"], ["pending", "Pending"], ["sent", "Sent"], ["skipped", "Skipped"], ["failed", "Failed"]]} />
				<ChipRow value={type} onChange={setType} options={[["", "All types"], ["pickup", "Pickup"], ["return_due", "Return due"], ["overdue", "Overdue"], ["follow_up", "Follow up"]]} />
			</View>
		</Screen>
	);
}
