import type { ReactNode } from "react";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Progress } from "@/common/components/ui/Feedback";
import { useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt } from "@/common/utils/format";
import type { Booking, BookingItem } from "@/modules/bookings/types/booking.types";
import { activeItems } from "@/modules/bookings/utils/bookingMath";
import { accLabel, accLines } from "../utils/rentalMath";

interface Props {
	booking: Booking;
	/** What the list is tracking: garments handed over, or garments received back. */
	track: "delivered" | "returned";
	action?: (it: BookingItem) => ReactNode;
}

// The garments of a booking with how far each has got: size and colour, barcode, accessories (and any that came back
// missing), and who handed it over or received it back and when. The count and bar above it say how many are done.
export function GarmentChecklist({ booking: b, track, action }: Props) {
	const { colors } = useTheme();
	const garments = useGarments();
	const items = activeItems(b);
	const done = items.filter((i) => (track === "delivered" ? i.deliveredAt : i.returnedAt)).length;

	return (
		<View>
			<View style={{ gap: 6, marginBottom: 8 }}>
				<AppText weight="bold">{done} of {items.length} {track}</AppText>
				<Progress pct={items.length ? Math.round((done / items.length) * 100) : 0} />
			</View>
			{items.map((it, n) => {
				const g = garments.find((x) => x.id === it.gid)!;
				const at = track === "delivered" ? it.deliveredAt : it.returnedAt;
				const by = track === "delivered" ? it.deliveredBy : it.returnedBy;
				const acc = accLines(g, it, b);
				const state = it.returnedAt ? "returned" : it.deliveredAt ? "delivered" : "pending";
				const act = action?.(it);
				return (
					<View key={it.gid} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderBottomWidth: n === items.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
						<GarmentThumb image={g.shown} hex={g.hex} size={56} />
						<View style={{ flex: 1, gap: 2 }}>
							<AppText weight="bold">{g.name}</AppText>
							<AppText size="sm" color="muted">{[g.size ? "Size " + g.size : "", g.color].filter(Boolean).join(" / ") || g.cat}</AppText>
							<AppText size="sm" color="muted" mono>{g.bc}</AppText>
							{acc.length ? <AppText size="sm" color={acc.some((a) => a.missing) ? "danger" : "muted"}>{acc.map(accLabel).join(", ")}</AppText> : null}
							{at ? <AppText size="xs" color="muted">{track === "delivered" ? "Handed over by " : "Received by "}{by || "staff"} on {dfmt(at)}</AppText> : null}
						</View>
						<View style={{ alignItems: "flex-end", gap: 6 }}>
							<Pill label={state === "returned" ? "Returned" : state === "delivered" ? "Delivered" : "Pending"} color={state === "returned" ? "success" : state === "delivered" ? "warning" : "muted"} />
							{act}
						</View>
					</View>
				);
			})}
		</View>
	);
}
