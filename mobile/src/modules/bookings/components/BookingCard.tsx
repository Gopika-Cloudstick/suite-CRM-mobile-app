import { memo } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import { daysBetween, dayWord, dfmt, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { markReady } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { balOf, effStatus, invTotal, lateOf, paidOf, rentalOf } from "../utils/bookingMath";

function Line({ icon, children, color }: { icon: IconName; children: React.ReactNode; color?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
			<Icon name={icon} size={16} color={color ?? colors.muted} />
			<View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 4 }}>{children}</View>
		</View>
	);
}

function BookingCardBase({ booking: b }: { booking: Booking }) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const garments = useAppSelector((s) => s.inventory.garments);
	const cust = useCustomers().find((c) => c.id === b.cust)!;
	const L = lateOf(b, cfg);
	const bal = balOf(b);
	const total = b.status === "cancelled" ? rentalOf(b, garments) : invTotal(b) || rentalOf(b, garments);
	const days = daysBetween(b.pickup, b.ret);
	const open = () => router.push({ pathname: "/booking/[id]", params: { id: b.id } });
	const rental = () => router.push({ pathname: "/rental/[id]", params: { id: b.id } });

	const action =
		b.status === "ready_to_deliver" ? <Button label="Hand over" icon="hanger" flex={1.3} onPress={rental} />
		: b.status === "booked" ? <Button label="Mark ready" flex={1.3} onPress={() => { const m = dispatch(markReady(b.id)); toast(m || `${b.id} is ready to deliver`); }} />
		: b.status === "delivered" ? <Button label="Receive return" flex={1.3} onPress={rental} />
		: b.status === "cancelled" ? <Button label="Cancelled" variant="ghost" flex={1.3} />
		: <Button label="Returned" icon="check" variant="tonal" flex={1.3} />;

	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 14 }, shadow("sm")]}>
			<Pressable onPress={open} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
				<Avatar name={cust.name} />
				<View style={{ flex: 1 }}>
					<AppText size="lg" weight="bold" numberOfLines={1}>{cust.name}</AppText>
					<AppText size="sm" color="muted" mono>{b.id} · {plural(b.items.length, "item")}{b.bulk ? " · Bulk" : ""}</AppText>
				</View>
				<Badge status={effStatus(b, cfg)} />
			</Pressable>
			<View style={{ gap: 8 }}>
				<Line icon="bag"><AppText size="md">Pickup </AppText><AppText size="md" weight="semibold">{dayWord(b.pickup, b.ptime)}</AppText></Line>
				<Line icon="undo"><AppText size="md">Return </AppText><AppText size="md" weight="semibold">{dfmt(b.ret)}</AppText><AppText size="md" color="muted"> ({plural(days, "day")})</AppText></Line>
				<Line icon="wallet">
					<AppText size="md" weight="semibold" mono>{b.status === "cancelled" ? `${money(total)} total` : bal > 0 ? `${money(total)} total ·` : `${money(paidOf(b) || total)} paid`}</AppText>
					{bal > 0 && b.status !== "cancelled" ? <AppText size="md" weight="semibold" color="warningText">{money(bal)} left to pay</AppText> : null}
				</Line>
				{L.days ? (
					<Line icon="alert" color={colors.statusOverdue}>
						<AppText size="md" weight="bold" color="statusOverdue">{plural(L.days, "day")} late · {money(L.fee)} late fee</AppText>
					</Line>
				) : null}
			</View>
			<View style={{ flexDirection: "row", gap: 8 }}>
				<Button icon="phone" variant="ghost" square accessibilityLabel={`Call ${cust.name}`} onPress={() => Linking.openURL(`tel:${cust.phone}`).catch(() => toast("Cannot place a call on this device"))} />
				<Button label="Details" variant="ghost" flex={1} onPress={open} />
				{action}
			</View>
		</View>
	);
}

export const BookingCard = memo(BookingCardBase);
