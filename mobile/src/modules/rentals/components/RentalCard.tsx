import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Kv } from "@/common/components/ui/Kv";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import { dfmt, dshort, money, plural, tfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, effStatus, lateOf } from "@/modules/bookings/utils/bookingMath";

export type RentalQueue = "deliver" | "return" | "overdue" | "completed";

interface Props {
	booking: Booking;
	queue: RentalQueue;
}

export function RentalCard({ booking: b, queue: f }: Props) {
	const { colors } = useTheme();
	const cfg = useCfg();
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const L = lateOf(b, cfg);
	const bal = balOf(b);
	const dep = cfg.deposit && b.deposit ? b.deposit.required : 0;
	const tm = f === "deliver" && b.ptime ? tfmt(b.ptime).split(" ") : null;
	const dd = dshort(f === "completed" ? b.actual || b.ret : f === "deliver" ? b.pickup : b.ret).split(" ");
	const go = () => router.push({ pathname: "/rental/[id]", params: { id: b.id } });
	const view = () => router.push({ pathname: "/booking/[id]", params: { id: b.id } });
	const owed = bal ? <AppText weight="semibold" color="warningText">{money(bal)}</AppText> : "Paid in full";

	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, overflow: "hidden" }, shadow("sm")]}>
			<View style={{ flexDirection: "row" }}>
				<View style={{ width: 76, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2, borderRightWidth: 1, borderRightColor: colors.border }}>
					<AppText size="xxl" weight="heavy" mono>{tm ? tm[0] : dd[0]}</AppText>
					<AppText size="xs" weight="bold" color="muted">{tm ? tm[1] : dd[1].toUpperCase()}</AppText>
				</View>
				<Pressable onPress={go} accessibilityRole="button" style={{ flex: 1, padding: 14, paddingHorizontal: 16, gap: 6 }}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
						<AppText size="lg" weight="bold" numberOfLines={1} style={{ flex: 1 }}>{c.name}</AppText>
						<Badge status={effStatus(b, cfg)} />
					</View>
					<AppText size="sm" color="muted" mono>{b.id} · {plural(b.items.filter((i) => i.status !== "removed").length, "garment")} · {b.staff}</AppText>
					<AppText size="sm" color="muted">
						{f === "overdue" ? "Was due " : f === "completed" ? "Returned " : "Return due "}
						<AppText size="sm" weight="semibold">{dfmt(f === "completed" ? b.actual || b.ret : b.ret)}</AppText>
					</AppText>
				</Pressable>
			</View>
			<View style={{ paddingHorizontal: 16, paddingBottom: 16, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 }}>
				{f === "deliver" ? (
					<>
						<Kv label="Balance due" value={owed} />
						<Kv label="Security deposit" value={dep ? money(dep) : "None"} last />
						<Actions><Button label="View booking" variant="ghost" flex={1} onPress={view} /><Button label="Hand over" icon="hanger" flex={1} onPress={go} /></Actions>
					</>
				) : null}
				{f === "return" ? (
					<>
						<Kv label="Balance due" value={owed} last />
						<Actions><Button label="View booking" variant="ghost" flex={1} onPress={view} /><Button label="Receive return" flex={1} onPress={go} /></Actions>
					</>
				) : null}
				{f === "overdue" ? (
					<>
						<View style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: 10 }}>
							<AppText weight="bold" color="statusOverdue">{plural(L.days, "day")} late</AppText>
							<AppText weight="bold">{money(L.fee)} late fee</AppText>
						</View>
						<Actions><Button label="Remind" icon="chat" variant="ghost" flex={1} onPress={() => toast("Reminder sent on WhatsApp")} /><Button label="Take return" flex={1} onPress={go} /></Actions>
					</>
				) : null}
				{f === "completed" ? (
					<>
						<Kv label="Deposit" value={b.deposit ? (b.deposit.status === "settled" ? "Settled" : "Awaiting settlement") : "No deposit"} last />
						<Actions>
							<Button label="View booking" variant="ghost" flex={1} onPress={view} />
							{b.deposit && b.deposit.status !== "settled" ? <Button label="Settle deposit" flex={1} onPress={go} /> : null}
						</Actions>
					</>
				) : null}
			</View>
		</View>
	);
}

function Actions({ children }: { children: React.ReactNode }) {
	return <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>{children}</View>;
}
