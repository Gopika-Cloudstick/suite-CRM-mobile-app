import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { Row } from "@/common/components/ui/Rows";
import { useBooking, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { alterationStatusSet } from "@/modules/bookings/store/bookingSlice";
import type { AlterationStatus } from "@/modules/bookings/types/booking.types";

export default function AlterationDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const [bid, gid] = (id ?? ":").split(":");
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const b = useBooking(bid);
	const garments = useGarments();
	const customers = useCustomers();
	const it = b?.items.find((i) => i.gid === gid);
	const a = it?.alt;
	if (!b || !a) return <Screen title="Alteration"><Empty text="Alteration not found" /></Screen>;
	const set = (to: AlterationStatus) => { dispatch(alterationStatusSet({ id: bid, gid, to, by: user })); toast(to === "completed" ? "Alteration completed" : "Work started"); };

	return (
		<Screen title="Alteration">
			<Card>
				<Row>
					<View style={{ flex: 1 }}>
						<AppText size="lg" weight="bold">{garments.find((g) => g.id === gid)?.name}</AppText>
						<AppText size="sm" color="muted">{b.id} · {customers.find((c) => c.id === b.cust)?.name}</AppText>
					</View>
					<Badge status={a.status} />
				</Row>
			</Card>
			<Card title="Details">
				<KvList rows={[["Location", a.loc], ["Requirement", a.req || "-"], ["Description", a.desc || "-"], ["Tailor", a.tailor], ["Expected completion", dfmt(a.due)], ["Booking pickup", dfmt(b.pickup)]]} />
			</Card>
			<View style={{ marginTop: 12, gap: 12 }}>
				{a.status === "pending" ? <Button label="Start work" variant="ghost" block onPress={() => set("in_progress")} /> : null}
				{a.status !== "completed" ? <Button label="Mark completed" block onPress={() => set("completed")} /> : null}
				<Button label="Print alteration" variant="ghost" block onPress={() => toast("Printing is not available in the demo build")} />
				<Button label="Open booking" variant="ghost" block onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })} />
			</View>
		</Screen>
	);
}
