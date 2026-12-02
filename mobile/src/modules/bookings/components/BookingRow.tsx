import { memo } from "react";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { FindRow } from "@/common/components/ui/FindList";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { money } from "@/common/utils/format";
import { statusOf } from "@/common/utils/status";
import { useAppSelector } from "@/store/hooks";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { Booking } from "../types/booking.types";
import { balOf, effStatus, invTotal, rentalOf } from "../utils/bookingMath";

// One booking as a quiet row: initials, name, "BK-1042 · garment names", total on the right. Tapping opens the booking.
function BookingRowBase({ booking: b, last }: { booking: Booking; last?: boolean }) {
	const { colors } = useTheme();
	const cfg = useCfg();
	const garments = useAppSelector((s) => s.inventory.garments);
	const cust = useCustomers().find((c) => c.id === b.cust);
	const live = b.items.filter((i) => i.status !== "removed");
	const first = garments.find((g) => g.id === live[0]?.gid)?.name ?? "No garments";
	const names = live.length > 1 ? `${first} +${live.length - 1}` : first;
	const total = b.status === "cancelled" ? rentalOf(b, garments) : invTotal(b) || rentalOf(b, garments);
	const bal = balOf(b);
	const [label, tone] = statusOf(effStatus(b, cfg));
	return (
		<FindRow
			name={cust?.name ?? b.id}
			title={cust?.name ?? b.id}
			last={last}
			compact
			sub={<AppText size="xs" color="muted" numberOfLines={1}>{b.id} · {names}</AppText>}
			value={money(total)}
			valueSub={bal > 0 ? <AppText size="xs" style={{ color: colors.warningText }}>{money(bal)} due</AppText> : <AppText size="xs" style={{ color: colors[tone] }}>{label}</AppText>}
			onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })}
		/>
	);
}

export const BookingRow = memo(BookingRowBase);
