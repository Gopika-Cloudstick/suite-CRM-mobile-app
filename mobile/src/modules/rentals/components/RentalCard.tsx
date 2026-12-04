import { memo } from "react";
import { Linking, Pressable } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { FindRow } from "@/common/components/ui/FindList";
import { Icon } from "@/common/components/ui/Icon";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, dshort, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, lateOf } from "@/modules/bookings/utils/bookingMath";
import { overdueReminderLink } from "../utils/rentalMath";

export type RentalQueue = "deliver" | "return" | "overdue" | "completed";

interface Props {
	booking: Booking;
	queue: RentalQueue;
}

// One hand-over as a row: name, "BK-1042 · garments", the date that matters on the right and what is owed under it.
// Tap opens the hand-over / return page, where payment, inspection and the deposit are handled.
export const RentalCard = memo(function RentalCard({ booking: b, queue: f }: Props) {
	const { colors } = useTheme();
	const cfg = useCfg();
	const garments = useAppSelector((s) => s.inventory.garments);
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const L = lateOf(b, cfg);
	const bal = balOf(b);
	const live = b.items.filter((i) => i.status !== "removed");
	const first = garments.find((g) => g.id === live[0]?.gid)?.name ?? "No garments";
	const names = live.length > 1 ? `${first} +${live.length - 1}` : first;
	const when = f === "deliver" ? "Pickup " + dshort(b.pickup) : f === "completed" ? "Returned " + dshort(b.actual || b.ret) : "Return " + dshort(b.ret);
	const remind = () => Linking.openURL(overdueReminderLink(c.name, c.phone, b.id, dfmt(b.ret), L.fee, cfg.countryCode)).catch(() => toast("WhatsApp is not available"));
	// A late booking says so wherever it is listed (Delivered shows late ones too, so they must stand out there).
	const under = f === "overdue" || (f === "return" && L.days > 0)
		? <AppText size="sm" style={{ color: colors.danger }}>{plural(L.days, "day")} late · {money(L.fee)}</AppText>
		: bal > 0 ? <AppText size="sm" style={{ color: colors.warningText }}>{money(bal)} due</AppText> : undefined;
	return (
		<FindRow
			name={c.name}
			title={c.name}
			sub={`${b.id} · ${names}`}
			value={when}
			valueSub={under}
			onPress={() => router.push({ pathname: "/rental/[id]", params: { id: b.id } })}
			right={f === "overdue" ? (
				<Pressable onPress={remind} hitSlop={8} accessibilityRole="button" accessibilityLabel="Send WhatsApp reminder" style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
					<Icon name="chat" size={16} color={colors.muted} />
				</Pressable>
			) : undefined}
		/>
	);
});
