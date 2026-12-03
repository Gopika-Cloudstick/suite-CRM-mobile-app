import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Icon } from "@/common/components/ui/Icon";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { useTheme } from "@/common/theme/ThemeProvider";
import { Empty } from "@/common/components/ui/Empty";
import { useBookings, useCan, useCfg, useCustomers, useScopedReminders } from "@/common/hooks/useLookups";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { reminderLink, reminderStatusOnServer, remindersRunOnServer } from "@/common/api/writes";
import { ReminderFilterSheet, reminderFilterCount, type ReminderFilters } from "../components/ReminderFilterSheet";

export default function RemindersPage() {
	const { colors } = useTheme();
	const can = useCan();
	const cfg = useCfg();
	const bookings = useBookings();
	const customers = useCustomers();
	const reminders = useScopedReminders();
	const params = useLocalSearchParams<{ status?: string }>();
	const [filters, setFilters] = useState<ReminderFilters>({ status: ["pending", "sent", "skipped", "failed"].includes(params.status ?? "") ? params.status! : "", type: "", channel: "", from: "", to: "" });
	const [sheet, setSheet] = useState(false);
	const n = reminderFilterCount(filters);

	const [q, setQ] = useState("");
	const rows = reminders.filter((r) => (!filters.status || r.status === filters.status) && (!filters.type || r.type === filters.type) && (!filters.channel || r.channel === filters.channel) && (!filters.from || r.on >= filters.from) && (!filters.to || r.on <= filters.to) && (r.booking + r.to + r.msg + r.type).toLowerCase().includes(q.trim().toLowerCase()));

	const send = (id: string, booking: string, msg: string) => {
		const b = bookings.find((x) => x.id === booking);
		const phone = customers.find((c) => c.id === b?.cust)?.phone;
		// The server makes the WhatsApp link; without it the message is addressed from the customer's number.
		const url = reminderLink(id) ?? (phone ? `https://wa.me/${cfg.countryCode}${phone}?text=${encodeURIComponent(msg)}` : "");
		if (!url) return toast("There is no phone number to send this to");
		Linking.openURL(url).then(() => reminderStatusOnServer(id, "sent")).catch(() => toast("WhatsApp is not available"));
	};

	return (
		<>
		<Screen
			title="Reminders"
			right={can("Rental", "change") ? <HeaderAction icon="bell" label="Generate reminders" onPress={() => void remindersRunOnServer()} /> : undefined}
			list={{
				data: rows,
				keyOf: (r) => r.id,
				joined: true,
				render: (r) => (
					<FindRow
						icon={r.type.includes("return") ? "swap" : r.type.includes("overdue") ? "alert" : "bell"}
						title={titleCase(r.type)}
						sub={<AppText size="sm" color="muted" numberOfLines={2}>{r.booking} · {r.to} · {r.msg}</AppText>}
						value={dfmt(r.on)}
						valueSub={<Badge status={r.status} />}
						right={r.status === "pending" || r.status === "failed" ? (
							<View style={{ flexDirection: "row", gap: 2 }}>
								<Pressable accessibilityRole="button" accessibilityLabel="Send on WhatsApp" hitSlop={6} onPress={() => send(r.id, r.booking, r.msg)} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><Icon name="chat" size={16} color={colors.text} /></Pressable>
								<Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={6} onPress={() => void reminderStatusOnServer(r.id, "skipped")} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}><Icon name="x" size={16} color={colors.muted} /></Pressable>
							</View>
						) : undefined}
						chevron={false}
					/>
				),
				empty: <Empty text="No reminders found" />
			}}
		>
			<SearchFilter value={q} onChange={setQ} placeholder="Booking, name or message" onFilter={() => setSheet(true)} active={n > 0} />
		</Screen>
		<ReminderFilterSheet visible={sheet} value={filters} onClose={() => setSheet(false)} onApply={setFilters} />
		</>
	);
}
