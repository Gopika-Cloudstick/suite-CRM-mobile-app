import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { useAppSelector } from "@/store/hooks";
import { Card } from "@/common/components/ui/Card";
import { Banner } from "@/common/components/ui/Feedback";
import { DateField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Row } from "@/common/components/ui/Rows";
import { useBooking, useCfg, useCustomers, useSpecial } from "@/common/hooks/useLookups";
import { TODAY } from "@/common/config/appConfig";
import { dfmt, money, plural, tfmt } from "@/common/utils/format";
import { PaymentSheet } from "@/modules/bookings/components/PaymentSheet";
import { activeItems, balOf, depositActive, effStatus, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { DeliverSheet } from "../components/DeliverSheet";
import { GarmentChecklist } from "../components/GarmentChecklist";
import { HandoverCard } from "../components/HandoverCard";
import { InspectSheet } from "../components/InspectSheet";
import { BookingDetailsCard, DamagesCard, GarmentsSummaryCard, HandoverHistoryCard, PaymentSummaryCard } from "../components/RentalSummary";
import { SettlementCard, SettlementRows } from "../components/SettlementCard";
import { settlementOf } from "../utils/rentalMath";

export default function RentalDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const special = useSpecial();
	const cfg = useCfg();
	const branches = useAppSelector((s) => s.branches.branches);
	const b = useBooking(id);
	const c = useCustomers().find((x) => x.id === b?.cust);
	const [rdate, setRdate] = useState(TODAY);
	const [sheet, setSheet] = useState<"" | "pay" | "deliver" | "inspect">("");
	const [gid, setGid] = useState("");

	if (!b || !c) return <Screen title="Rental"><AppText color="muted">Booking not found.</AppText></Screen>;

	const bal = balOf(b);
	const inv = b.invoice && b.invoice.status !== "cancelled" ? b.invoice : null;
	const hasDep = depositActive(b, branches);
	const close = () => setSheet("");
	const title = (b.status === "ready_to_deliver" ? "Deliver " : b.status === "returned" ? "Returned " : "Return ") + b.id;
	// The late fee is counted up to the return date chosen here, as it will be when the garments are returned.
	const preview = settlementOf(b, cfg, rdate);

	return (
		<>
			<Screen title={title}>
				<Card>
					<Row>
						<Avatar name={c.name} />
						<View style={{ flex: 1 }}>
							<AppText weight="bold">{c.name}</AppText>
							<AppText size="sm" color="muted">{b.id} · {c.phone}</AppText>
						</View>
						<Badge status={effStatus(b, cfg)} />
					</Row>
					<Row gap={0} between>
						<AppText size="sm" style={{ marginTop: 10 }}>Pickup {dfmt(b.pickup)}{b.ptime ? ", " + tfmt(b.ptime) : ""}</AppText>
						<AppText size="sm" style={{ marginTop: 10 }}>Return due {dfmt(b.ret)}</AppText>
					</Row>
					<Row gap={0} between>
						<AppText size="sm" color="muted" style={{ marginTop: 4 }}>Items {activeItems(b).length}</AppText>
						<AppText size="sm" color="muted" style={{ marginTop: 4 }}>Sales person {b.staff || "-"}</AppText>
					</Row>
				</Card>

				{b.status === "ready_to_deliver" ? (
					<>
						<Card collapsible title="Invoice and payment" actions={inv ? <Button label="View invoice" size="sm" variant="ghost" onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: b.id } })} /> : undefined}>
							{inv ? (
								<>
									<KvList rows={[
										["Invoice", inv.no],
										["Total", money(invTotal(b))],
										["Paid", money(paidOf(b))],
										["Balance", <AppText key="b" weight="semibold" color={bal ? "danger" : "success"}>{money(bal)}</AppText>],
										...(hasDep && b.deposit ? [["Security deposit", `${money(b.deposit.collected)} of ${money(b.deposit.required)} collected`] as [string, string]] : [])
									]} />
									{bal ? <View style={{ marginTop: 10 }}><Button label={`Collect balance ${money(bal)}`} block onPress={() => setSheet("pay")} /></View> : null}
								</>
							) : <AppText color="muted">No invoice yet. Create the invoice before delivering.</AppText>}
						</Card>
						<Card collapsible title="Garments">
							<GarmentChecklist booking={b} track="delivered" />
							{b.verified ? (
								// Verification is done: no verify/deliver button is offered again. The next step is the pickup handover below.
								<View style={{ marginTop: 10 }}><Banner color="success" title="Garments verified" text="Next: confirm the pickup handover below. The booking is marked Delivered once it is confirmed." /></View>
							) : (
								<>
									<View style={{ marginTop: 10 }}><Button label="Verify Garment" block disabled={bal > 0 || !inv} onPress={() => setSheet("deliver")} /></View>
									{bal > 0 ? <AppText size="sm" color="muted" style={{ marginTop: 6 }}>Collect the balance of {money(bal)} first.</AppText> : null}
								</>
							)}
						</Card>
						<HandoverCard booking={b} kind="pickup" />
					</>
				) : null}

				{b.status === "delivered" ? (
					<>
						<Card collapsible title="Return garments">
							<DateField label="Return date" min={special("backdate_return") ? b.pickup : TODAY} max={TODAY} value={rdate} onChange={setRdate} hint={special("backdate_return") ? "Late fees are counted up to this date" : "Today. Your role may not backdate a return."} disabled={!special("backdate_return")} />
							<View style={{ marginTop: 8 }}>
								<GarmentChecklist booking={b} track="returned" action={(it) => (it.returnedAt ? null : <Button label="Receive" size="sm" onPress={() => { setGid(it.gid); setSheet("inspect"); }} />)} />
							</View>
						</Card>
						<HandoverCard booking={b} kind="return" />
						<HandoverCard booking={b} kind="pickup" />
						<Card collapsible title={hasDep ? "Late fee and settlement" : "Late fee and damage"}>
							<KvList rows={[
								[preview.lateDays > 0 ? `Late fee (${plural(preview.lateDays, "day")} late, returned on ${dfmt(rdate)})` : "Late fee so far", money(preview.lateFee)],
								["Damage so far", money(preview.damage)]
							]} />
							{bal > 0 ? <View style={{ marginTop: 10 }}><Button label={`Collect balance ${money(bal)}`} block onPress={() => setSheet("pay")} /></View> : null}
							{hasDep && b.deposit ? (
								<View style={{ marginTop: 12 }}>
									<AppText weight="bold">Settlement preview</AppText>
									<SettlementRows s={preview} />
									<AppText size="sm" color="muted" style={{ marginTop: 6 }}>The deposit is settled once every garment is returned.</AppText>
								</View>
							) : <AppText size="sm" color="muted" style={{ marginTop: 6 }}>Late fee and damage are added to the invoice once every garment is returned.</AppText>}
						</Card>
					</>
				) : null}

				{b.status === "returned" || b.status === "cancelled" ? (
					<>
						{b.status === "returned" ? <View style={{ marginTop: 12 }}><Banner color="success" title="Returned" text="All garments have been returned, so returns are closed." /></View> : null}
						<BookingDetailsCard booking={b} />
						<PaymentSummaryCard booking={b} />
						{bal > 0 && b.status === "returned" ? <View style={{ marginTop: 10 }}><Button label={`Collect ${money(bal)}`} block onPress={() => setSheet("pay")} /></View> : null}
						<GarmentsSummaryCard booking={b} />
						{b.status === "returned" ? <HandoverCard booking={b} kind="return" /> : null}
						<HandoverHistoryCard booking={b} />
						<DamagesCard booking={b} />
						{hasDep && b.deposit ? <SettlementCard booking={b} /> : null}
					</>
				) : null}
			</Screen>
			<PaymentSheet booking={b} visible={sheet === "pay"} onClose={close} />
			<DeliverSheet booking={b} visible={sheet === "deliver"} onClose={close} />
			<InspectSheet booking={b} gid={gid} date={rdate} visible={sheet === "inspect"} onClose={close} />
		</>
	);
}
