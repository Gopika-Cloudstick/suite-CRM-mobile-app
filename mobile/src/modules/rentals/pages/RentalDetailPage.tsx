import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { DateField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Row, Swatch } from "@/common/components/ui/Rows";
import { useBooking, useCfg, useCustomers, useGarments, useUser } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { TODAY } from "@/common/config/appConfig";
import { daysBetween, dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { PaymentSheet } from "@/modules/bookings/components/PaymentSheet";
import { depositSettled } from "@/modules/bookings/store/bookingSlice";
import { activeItems, balOf, effStatus, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { DeliverSheet } from "../components/DeliverSheet";
import { HandoverCard } from "../components/HandoverCard";
import { InspectSheet } from "../components/InspectSheet";

export default function RentalDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const user = useUser();
	const cfg = useCfg();
	const garments = useGarments();
	const b = useBooking(id);
	const c = useCustomers().find((x) => x.id === b?.cust);
	const [rdate, setRdate] = useState(TODAY);
	const [sheet, setSheet] = useState<"" | "pay" | "deliver" | "inspect">("");
	const [gid, setGid] = useState("");

	if (!b || !c) return <Screen title="Rental"><AppText color="muted">Booking not found.</AppText></Screen>;

	// The late fee is counted up to the return date chosen here, as it will be when the garments are returned.
	const lateDays = Math.max(0, daysBetween(b.ret, rdate));
	const bal = balOf(b);
	const inv = b.invoice;
	const hasDep = cfg.deposit && !!b.deposit;
	const close = () => setSheet("");
	const title = (b.status === "ready_to_deliver" ? "Deliver " : b.status === "returned" ? "Returned " : "Return ") + b.id;
	const gOf = (g: string) => garments.find((x) => x.id === g)!;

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
						<AppText size="sm" style={{ marginTop: 10 }}>Pickup {dfmt(b.pickup)}</AppText>
						<AppText size="sm" style={{ marginTop: 10 }}>Return {dfmt(b.ret)}</AppText>
					</Row>
				</Card>

				{b.status === "ready_to_deliver" ? (
					<>
						<Card title="Invoice and payment">
							{inv ? (
								<>
									<KvList rows={[["Invoice", inv.no], ["Total", money(invTotal(b))], ["Paid", money(paidOf(b))], ["Balance", <AppText key="b" weight="semibold" color={bal ? "danger" : "success"}>{money(bal)}</AppText>]]} />
									{bal ? <View style={{ marginTop: 10 }}><Button label={`Collect balance ${money(bal)}`} block onPress={() => setSheet("pay")} /></View> : null}
								</>
							) : <AppText color="muted">Not billed</AppText>}
						</Card>
						<HandoverCard booking={b} kind="pickup" />
						<Card title="Garments">
							{activeItems(b).map((it) => {
								const g = gOf(it.gid);
								return (
									<View key={it.gid} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 6 }}>
										<Swatch hex={g.hex} />
										<View style={{ flex: 1 }}>
											<AppText weight="bold">{g.name}</AppText>
											<AppText size="sm" color="muted">{g.bc}{it.acc.length ? ` · + ${it.acc.length} accessories` : ""}</AppText>
										</View>
									</View>
								);
							})}
							<View style={{ marginTop: 10 }}><Button label="Deliver garments" block disabled={bal > 0} onPress={() => setSheet("deliver")} /></View>
							{bal > 0 ? <AppText size="sm" color="muted" style={{ marginTop: 6 }}>Collect the balance of {money(bal)} first.</AppText> : null}
						</Card>
					</>
				) : null}

				{b.status === "delivered" ? (
					<>
						<Card title="Return garments">
							<DateField label="Return date" min={b.pickup} max={TODAY} value={rdate} onChange={setRdate} hint="Late fees are counted up to this date" />
							<View style={{ marginTop: 8 }}>
								{activeItems(b).map((it) => {
									const g = gOf(it.gid);
									return (
										<View key={it.gid} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
											<Swatch hex={g.hex} />
											<View style={{ flex: 1 }}>
												<AppText weight="bold">{g.name}</AppText>
												<AppText size="sm" color="muted">{g.bc}</AppText>
											</View>
											{it.returnedAt ? <Pill label="Returned" color="success" /> : <Button label="Return" size="sm" onPress={() => { setGid(it.gid); setSheet("inspect"); }} />}
										</View>
									);
								})}
							</View>
						</Card>
						<HandoverCard booking={b} kind="return" />
						<Card title={hasDep ? "Late fee and settlement" : "Late fee and damage"}>
							<KvList rows={[["Late days", String(lateDays)], ["Late fee", money(lateDays * cfg.lateFee)], ...(hasDep ? [["Deposit collected", money(b.deposit!.collected)] as [string, string]] : [])]} />
							<AppText size="sm" color="muted" style={{ marginTop: 6 }}>Finish returning every garment to settle this booking.</AppText>
						</Card>
					</>
				) : null}

				{b.status === "returned" || b.status === "cancelled" ? (
					<>
						<Card title="Returned">
							<KvList rows={[["Returned on", dfmt(b.actual)], ...(bal > 0 ? [["Balance due", <AppText key="bd" weight="semibold" color="danger">{money(bal)}</AppText>] as [string, React.ReactNode]] : []), ["Late fee", money(b.deposit ? b.deposit.late + (inv?.lateFee ?? 0) : inv?.lateFee ?? 0)], ["Damage charges", money(b.damages.reduce((s, d) => s + d.repair + d.replace, 0))]]} />
						{bal > 0 && b.status === "returned" ? <View style={{ marginTop: 10 }}><Button label={`Collect ${money(bal)}`} block onPress={() => setSheet("pay")} /></View> : null}
						</Card>
						{b.handovers.some((h) => h.kind === "return") ? <HandoverCard booking={b} kind="return" /> : null}
						{hasDep && b.deposit ? (() => {
							const d = b.deposit;
							const ded = d.late + d.damage;
							// What the deposit could not cover was added to the invoice (extra due); the rest of the deposit goes back.
							const extra = (inv?.lateFee ?? 0) + (inv?.damage ?? 0);
							const refund = Math.max(0, d.collected - ded);
							return (
								<Card title="Deposit settlement">
									<KvList rows={[["Collected", money(d.collected)], ["Deducted: late fee", money(d.late)], ["Deducted: damage", money(d.damage)], ...(extra ? [["Extra due (added to the invoice)", money(extra)] as [string, string]] : []), ["Refund", money(refund), true], ["Status", d.status === "settled" ? <Badge key="s" status="settled" /> : <Badge key="s" status="pending" label="Awaiting settlement" />]]} />
									{d.status !== "settled" ? <View style={{ marginTop: 10 }}><Button label="Settle deposit" block onPress={() => { dispatch(depositSettled({ id: b.id, by: user })); toast("Deposit settled"); }} /></View> : null}
								</Card>
							);
						})() : null}
					</>
				) : null}
			</Screen>
			<PaymentSheet booking={b} visible={sheet === "pay"} onClose={close} />
			<DeliverSheet booking={b} visible={sheet === "deliver"} onClose={close} />
			<InspectSheet booking={b} gid={gid} date={rdate} visible={sheet === "inspect"} onClose={close} />
		</>
	);
}
