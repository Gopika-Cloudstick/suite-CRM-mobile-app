import { useState } from "react";
import { customerRemoveOnServer } from "@/common/api/writes";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { Kpi, KpiGrid, Half } from "@/common/components/ui/Rows";
import { KvList } from "@/common/components/ui/Kv";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Section } from "@/common/components/ui/Section";
import { useBookings, useCfg, useCustomer, useScope, useStaffName } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { CustomerTabs } from "../components/CustomerTabs";
import { removeCustomer } from "../store/customerSlice";
import { custStats } from "../utils/customerStats";

// Average gap in days between the booking dates, as the website's "about one booking every N days".
function everyDays(dates: string[]) {
	const d = dates.map((x) => new Date(x + "T00:00:00").getTime()).sort((a, b) => a - b);
	if (d.length < 2) return 0;
	return Math.round((d[d.length - 1] - d[0]) / 86400000 / (d.length - 1));
}

export default function CustomerDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const c = useCustomer(id);
	const cfg = useCfg();
	const scope = useScope();
	const staffName = useStaffName();
	const bookings = useBookings();
	const branches = useAppSelector((s) => s.branches.branches);
	const sales = useAppSelector((s) => s.sales.sales);
	const [sheet, setSheet] = useState<"" | "edit" | "delete">("");

	if (!c) return <Screen title="Customer"><Empty text="Customer not found" /></Screen>;
	const s = custStats(c, bookings);
	const bs = bookings.filter((b) => b.cust === c.id);
	const close = () => setSheet("");
	const first = c.name.split(" ")[0];
	const live = bs.filter((b) => b.status !== "cancelled");
	const garmentsRented = live.reduce((n, b) => n + b.items.filter((i) => i.status !== "removed").length, 0);
	const gap = everyDays(live.map((b) => b.booked));
	const firstBooking = live.map((b) => b.booked).sort()[0];

	const del = () => {
		close();
		if (bs.length || sales.some((x) => x.cust === c.name)) return toast("This customer has bookings or sales and cannot be deleted");
		dispatch(removeCustomer(c.id));
		customerRemoveOnServer(c.id);
		router.back();
	};

	return (
		<>
			<Screen title={c.name} right={<HeaderAction icon="edit" label="Edit" onPress={() => setSheet("edit")} />}>
				<Card>
					<View style={{ alignItems: "center", gap: 4 }}>
						<Avatar name={c.name} size={64} />
						<AppText size="lg" weight="bold" style={{ marginTop: 6 }}>{c.name}</AppText>
						<AppText size="sm" color="muted" mono>{c.code}  ·  +91 {c.phone}</AppText>
						<View style={{ flexDirection: "row", gap: 12, marginTop: 14, alignSelf: "stretch" }}>
							<Button label="Call" icon="phone" variant="ghost" flex={1} onPress={() => Linking.openURL(`tel:${c.phone}`).catch(() => toast("Cannot place a call on this device"))} />
							<Button label="Chat" icon="chat" variant="ghost" flex={1} onPress={() => Linking.openURL(`https://wa.me/${cfg.countryCode}${c.phone}`).catch(() => toast("WhatsApp is not available"))} />
						</View>
					</View>
				</Card>

				<View style={{ marginTop: 12 }}>
					<KpiGrid>
						<Half><Kpi label="Total bookings" value={s.live} /></Half>
						<Half><Kpi label="Total amount spent" value={money(s.total)} color="success" /></Half>
						<Half><Kpi label="Pending amount" value={money(s.pending)} color={s.pending ? "warning" : undefined} /></Half>
						<Half><Kpi label="Last booking" value={s.last ? dfmt(s.last) : "-"} /></Half>
					</KpiGrid>
				</View>

				<Section title="Customer information" />
				<Card style={{ marginTop: 0 }}>
					<KvList rows={[
						["Customer ID", c.code],
						["Phone", c.phone],
						...(c.createdBy ? [["Created by", staffName(c.createdBy) || "-"] as [string, string]] : []),
						...(scope.isBound ? [] : [["Branch", branches.find((b) => b.id === c.branch)?.name ?? "-"] as [string, string]]),
						["Registered on", dfmt(c.since)],
						["Email", c.email || "-"],
						["Address", [c.address, c.city].filter(Boolean).join(", ") || "-"],
						["ID proof type", c.idType || "-"],
						["ID proof number", c.idNo || "-"],
						["ID proof document", c.idDoc || (c.idType ? "Not uploaded" : "-")]
					]} />
				</Card>

				{live.length ? (
					<AppText size="sm" color="muted" style={{ marginTop: 12 }}>
						<AppText size="sm" weight="bold">Rental frequency: </AppText>
						{live.length} {live.length === 1 ? "booking" : "bookings"}, {garmentsRented} {garmentsRented === 1 ? "garment" : "garments"} rented
						{gap ? `, about one booking every ${gap} ${gap === 1 ? "day" : "days"}` : ""}
						{firstBooking ? ` (since ${dfmt(firstBooking)})` : ""}.
					</AppText>
				) : null}

				<Card>
					<CustomerTabs customer={c} bookings={bs} by={cfg.user} />
				</Card>

				<View style={{ marginTop: 16, gap: 12 }}>
					<Button label={`New booking for ${first}`} block onPress={() => router.push({ pathname: "/booking/new", params: { customer: c.id } })} />
					<Button label="Delete customer" variant="danger" block onPress={() => setSheet("delete")} />
				</View>
			</Screen>
			<CustomerFormSheet visible={sheet === "edit"} customer={c} onClose={close} />
			<ConfirmSheet visible={sheet === "delete"} title="Delete customer" text={`Delete ${c.name}? A customer with bookings, invoices or sales cannot be deleted. This cannot be undone.`} label="Delete" onClose={close} onConfirm={del} />
		</>
	);
}
