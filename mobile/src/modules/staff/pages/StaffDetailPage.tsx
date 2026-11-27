import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { AppText } from "@/common/components/ui/AppText";
import { Screen } from "@/common/components/layout/Screen";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { ListItem, Stack } from "@/common/components/ui/Rows";
import { useBookings } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { invTotal } from "@/modules/bookings/utils/bookingMath";
import { CredentialsSheet, type Credentials } from "../components/CredentialsSheet";
import { ResetPasswordSheet } from "../components/ResetPasswordSheet";
import { StaffFormSheet } from "../components/StaffFormSheet";
import { setStaffActive } from "../store/staffSlice";

export default function StaffDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const s = useAppSelector((st) => st.staff.staff.find((x) => x.id === id));
	const branches = useAppSelector((st) => st.branches.branches);
	const bookings = useBookings();
	const discounts = useAppSelector((st) => st.discounts.requests);
	const dispatch = useAppDispatch();
	const myId = useAppSelector((st) => st.settings.userId);
	const [tab, setTab] = useState("bookings");
	const [sheet, setSheet] = useState<"" | "edit" | "password" | "status">("");
	const [creds, setCreds] = useState<Credentials | null>(null);
	if (!s) return <Screen title="Staff"><Empty text="Staff member not found" /></Screen>;
	const requests = discounts.filter((d) => d.by === s.name);
	const bs = bookings.filter((b) => b.staff === s.name);
	const isMe = s.id === myId;
	const close = () => setSheet("");
	const toggle = () => {
		dispatch(setStaffActive({ id: s.id, active: !s.active }));
		close();
		toast(s.active ? "Staff deactivated" : "Staff activated");
	};

	return (
		<>
		<Screen title={s.name} right={<HeaderAction icon="edit" label="Edit" onPress={() => setSheet("edit")} />}>
			<Card><KvList rows={[["Staff ID", s.code], ["Email (login)", s.email], ["Role", s.role], ["Branch", branches.find((b) => b.id === s.branch)?.name ?? "-"], ["Phone", s.phone || "-"], ["Joined", dfmt(s.joined)], ["Max discount", s.maxDiscount + "%"], ["Status", s.active ? "Active" : "Inactive"]]} /></Card>
			<View style={{ marginTop: 12, gap: 12 }}>
				<Button label="Reset password" icon="shield" variant="ghost" block onPress={() => setSheet("password")} />
				{isMe ? null : <Button label={s.active ? "Deactivate" : "Activate"} variant={s.active ? "danger" : "solid"} block onPress={() => (s.active ? setSheet("status") : toggle())} />}
			</View>
			<View style={{ height: 12 }} />
			<Segmented value={tab} onChange={setTab} options={[["bookings", "Bookings"], ["invoices", "Invoices"], ["discounts", "Discounts"]]} />
			{tab === "bookings" ? <Stack>{bs.length ? bs.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="No bookings" />}</Stack> : null}
			{tab === "invoices" ? <Stack>{bs.filter((b) => b.invoice).map((b) => <ListItem key={b.id} title={b.invoice!.no} subtitle={dfmt(b.invoice!.date)} right={<AppText weight="bold">{money(invTotal(b))}</AppText>} onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })} />)}{bs.length ? null : <Empty text="No invoices" />}</Stack> : null}
			{tab === "discounts" ? <Card><KvList rows={[["Discount requests", String(requests.length)], ["Approved", String(requests.filter((d) => d.status === "approved").length)], ["Pending", String(requests.filter((d) => d.status === "pending").length)], ["Rejected", String(requests.filter((d) => d.status === "rejected").length)], ["Highest percent", requests.length ? Math.max(...requests.map((d) => d.pct)) + "%" : "-"]]} /></Card> : null}
		</Screen>
		<StaffFormSheet visible={sheet === "edit"} staff={s} onClose={close} onCreated={setCreds} />
		<ResetPasswordSheet staff={sheet === "password" ? s : null} onClose={close} onGenerated={setCreds} />
		<ConfirmSheet visible={sheet === "status"} title="Deactivate staff" text={`${s.name} will no longer be able to sign in. You can activate them again later.`} label="Deactivate" onClose={close} onConfirm={toggle} />
		<CredentialsSheet credentials={creds} onClose={() => setCreds(null)} />
		</>
	);
}

