import { useState } from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { TextField } from "@/common/components/ui/Fields";
import { Kpi, KpiGrid, Half, Stack } from "@/common/components/ui/Rows";
import { Kv, KvList } from "@/common/components/ui/Kv";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Section, LinkText } from "@/common/components/ui/Section";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBookings, useCfg, useCustomer } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { CustomerFormSheet } from "../components/CustomerFormSheet";
import { addNote, removeCustomer } from "../store/customerSlice";
import { custStats } from "../utils/customerStats";

export default function CustomerDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const c = useCustomer(id);
	const cfg = useCfg();
	const bookings = useBookings();
	const [sheet, setSheet] = useState<"" | "edit" | "note" | "delete">("");
	const [note, setNote] = useState("");

	if (!c) return <Screen title="Customer"><Empty text="Customer not found" /></Screen>;
	const s = custStats(c, bookings);
	const bs = bookings.filter((b) => b.cust === c.id);
	const close = () => setSheet("");
	const first = c.name.split(" ")[0];

	const del = () => {
		close();
		if (bs.length) return toast("This customer has bookings and cannot be deleted");
		dispatch(removeCustomer(c.id));
		router.back();
		toast("Customer deleted");
	};

	return (
		<>
			<Screen title={c.name} right={<HeaderAction icon="edit" label="Edit" onPress={() => setSheet("edit")} />}>
				<Card>
					<View style={{ alignItems: "center", gap: 4 }}>
						<Avatar name={c.name} size={64} />
						<AppText size="lg" weight="bold" style={{ marginTop: 6 }}>{c.name}</AppText>
						<AppText size="sm" color="muted" mono>{c.code}</AppText>
						<View style={{ flexDirection: "row", gap: 12, marginTop: 14, alignSelf: "stretch" }}>
							<Button label="Call" icon="phone" variant="ghost" flex={1} onPress={() => Linking.openURL(`tel:${c.phone}`).catch(() => toast("Cannot place a call on this device"))} />
							<Button label="Chat" icon="chat" variant="ghost" flex={1} onPress={() => Linking.openURL(`https://wa.me/${cfg.countryCode}${c.phone}`).catch(() => toast("WhatsApp is not available"))} />
						</View>
					</View>
				</Card>
				<View style={{ marginTop: 12 }}>
					<KpiGrid>
						<Half><Kpi label="Bookings" value={s.n} /></Half>
						<Half><Kpi label="Total amount" value={money(s.total)} /></Half>
						<Half><Kpi label="Pending amount" value={money(s.pending)} color={s.pending ? "danger" : "success"} /></Half>
						<Half><Kpi label="Registered" value={dfmt(c.since)} /></Half>
					</KpiGrid>
				</View>
				<Section title="Details" />
				<Card style={{ marginTop: 0 }}>
					<KvList rows={[["Phone", c.phone], ["Email", c.email || "-"], ["City", c.city || "-"], ["Address", c.address || "-"], ["ID proof", c.idType ? `${c.idType} · ${"•".repeat(Math.max(0, c.idNo.length - 4)) + c.idNo.slice(-4)}` : "-"]]} />
				</Card>
				<Section title={`Bookings (${bs.length})`} />
				<Stack>{bs.length ? bs.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="No bookings yet" />}</Stack>
				<Section title="Notes" right={<LinkText label="Add note" onPress={() => { setNote(""); setSheet("note"); }} />} />
				<Card style={{ marginTop: 0 }}>
					{c.notes.length ? c.notes.map((n, i) => <Kv key={i} label={n[0]} value={<AppText size="sm" color="muted">{dfmt(n[1])}</AppText>} last={i === c.notes.length - 1} />) : <AppText color="muted">No notes yet.</AppText>}
				</Card>
				<View style={{ marginTop: 16, gap: 12 }}>
					<Button label={`New booking for ${first}`} block onPress={() => router.push({ pathname: "/booking/new", params: { customer: c.id } })} />
					<Button label="Delete customer" variant="danger" block onPress={() => setSheet("delete")} />
				</View>
			</Screen>
			<CustomerFormSheet visible={sheet === "edit"} customer={c} onClose={close} />
			<Sheet footer={
					<>
						<Button label="Save note" block onPress={() => { if (!note.trim()) return toast("Write a note first"); dispatch(addNote({ id: c.id, text: note.trim(), date: TODAY })); close(); }} />
					</>
				} visible={sheet === "note"} title="Add note" onClose={close}>
				<TextField label="Note" multiline value={note} onChange={setNote} />
			</Sheet>
			<ConfirmSheet visible={sheet === "delete"} title="Delete customer" text={`Delete ${c.name}? A customer with bookings, invoices or sales cannot be deleted. This cannot be undone.`} label="Delete" onClose={close} onConfirm={del} />
		</>
	);
}

