import { memo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { useCan, useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";
import { daysBetween, dayWord, dshort, money, plural, tfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { markReady } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { balOf, effStatus, invTotal, lateOf, rentalOf } from "../utils/bookingMath";

function Line({ icon, children, color }: { icon: IconName; children: React.ReactNode; color?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
			<Icon name={icon} size={16} color={color ?? colors.muted} />
			<View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 4 }}>{children}</View>
		</View>
	);
}

function Cell({ label, value, color }: { label: string; value: string; color?: ColorName }) {
	return (
		<View style={{ flex: 1, minWidth: 0 }}>
			<AppText size="xs" color="muted" numberOfLines={1}>{label}</AppText>
			<AppText size="md" weight="semibold" mono numberOfLines={1} style={{ marginTop: 2 }} color={color}>{value}</AppText>
		</View>
	);
}

function BookingCardBase({ booking: b }: { booking: Booking }) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const can = useCan();
	const garments = useAppSelector((s) => s.inventory.garments);
	const cust = useCustomers().find((c) => c.id === b.cust)!;
	const L = lateOf(b, cfg);
	const bal = balOf(b);
	const total = b.status === "cancelled" ? rentalOf(b, garments) : invTotal(b) || rentalOf(b, garments);
	const days = daysBetween(b.pickup, b.ret);
	const open = () => router.push({ pathname: "/booking/[id]", params: { id: b.id } });
	const rental = () => router.push({ pathname: "/rental/[id]", params: { id: b.id } });

	const action =
		b.status === "ready_to_deliver" ? (can("Rental", "change") ? <Button label="Hand over" icon="hanger" flex={1.3} onPress={rental} /> : null)
		: b.status === "booked" ? (!can("Booking", "change") ? null : <Button label="Mark ready" flex={1.3} onPress={() => { const m = dispatch(markReady(b.id)); toast(m || `${b.id} is ready to deliver`); }} />)
		: b.status === "delivered" ? (can("Rental", "change") ? <Button label="Receive return" flex={1.3} onPress={rental} /> : null)
		: b.status === "cancelled" ? <Button label="Cancelled" variant="ghost" flex={1.3} />
		: <Button label="Returned" icon="check" variant="tonal" flex={1.3} />;

	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 12 }, shadow("sm")]}>
			<Pressable onPress={open} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
				<Avatar name={cust.name} />
				<View style={{ flex: 1 }}>
					<AppText size="lg" weight="bold" numberOfLines={1}>{cust.name}</AppText>
					<AppText size="sm" color="muted" mono numberOfLines={1}>{cust.phone}</AppText>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
						<AppText size="sm" color="muted" mono>{b.id} · {plural(b.items.filter((i) => i.status !== "removed").length, "item")}</AppText>
						{b.bulk ? <Pill label="Bulk" color="primary" /> : null}
					</View>
				</View>
				<Badge status={effStatus(b, cfg)} />
			</Pressable>
			<View style={{ gap: 10 }}>
				{/* Two fixed rows of three, so every card has the same shape and nothing stacks into a long list. */}
				<View style={{ flexDirection: "row", gap: 12 }}>
					<Cell label={b.ptime ? `Pickup · ${tfmt(b.ptime)}` : "Pickup"} value={dayWord(b.pickup)} />
					<Cell label={`Return · ${days}d`} value={dshort(b.ret)} />
					<Cell label="Booked" value={dshort(b.booked)} />
				</View>
				<View style={{ flexDirection: "row", gap: 12 }}>
					<Cell label={b.status === "cancelled" ? "Rental" : "Total"} value={money(total)} />
					<Cell label="Advance" value={b.invoice && b.invoice.status !== "cancelled" ? money(b.invoice.advance) : "-"} />
					{b.invoice && b.invoice.status !== "cancelled"
						? <Cell label={b.invoice.no} value={bal > 0 ? `${money(bal)} due` : "Paid"} color={bal > 0 ? "warningText" : "success"} />
						: <Cell label="Invoice" value="None" />}
				</View>
				{L.days ? (
					<Line icon="alert" color={colors.statusOverdue}>
						<AppText size="md" weight="bold" color="statusOverdue">{plural(L.days, "day")} late · {money(L.fee)} late fee</AppText>
					</Line>
				) : null}
			</View>
			<View style={{ flexDirection: "row", gap: 8 }}>
				<Button label="Details" variant="ghost" flex={1} onPress={open} />
				{action}
			</View>
		</View>
	);
}

export const BookingCard = memo(BookingCardBase);
