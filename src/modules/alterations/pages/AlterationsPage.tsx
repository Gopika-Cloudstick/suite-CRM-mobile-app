import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { TODAY } from "@/common/config/appConfig";
import { useBookings, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { alterationStatusSet } from "@/modules/bookings/store/bookingSlice";
import { altsOf } from "@/modules/bookings/utils/bookingMath";
import type { AlterationStatus } from "@/modules/bookings/types/booking.types";

export function useAlterationEntries() {
	const bookings = useBookings();
	return bookings.filter((b) => b.status !== "cancelled").flatMap((b) => altsOf(b).map((it) => ({ b, it, alt: it.alt! })));
}

export default function AlterationsPage() {
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const garments = useGarments();
	const customers = useCustomers();
	const entries = useAlterationEntries();
	const [tab, setTab] = useState("all");
	const [q, setQ] = useState("");
	const count = (s: string) => entries.filter((e) => e.alt.status === s).length;
	const gName = (id: string) => garments.find((g) => g.id === id)?.name ?? "";
	const cName = (id: string) => customers.find((c) => c.id === id)?.name ?? "";

	const rows = entries.filter((e) => (tab === "all" || e.alt.status === tab) && (e.b.id + cName(e.b.cust) + gName(e.it.gid)).toLowerCase().includes(q.toLowerCase()));
	const set = (bid: string, gid: string, to: AlterationStatus) => { dispatch(alterationStatusSet({ id: bid, gid, to, by: user })); toast(to === "completed" ? "Alteration completed" : "Work started"); };

	return (
		<Screen
			title="Alterations"
			list={{
				data: rows,
				keyOf: (e) => e.b.id + e.it.gid,
				render: ({ b, it, alt }) => {
					const late = alt.status !== "completed" && alt.due < TODAY;
					return (
						<Card style={{ marginTop: 0, gap: 8 }}>
							<Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/alteration/[id]", params: { id: `${b.id}:${it.gid}` } })} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
								<View style={{ flex: 1 }}>
									<AppText weight="bold">{gName(it.gid)}</AppText>
									<AppText size="sm" color="muted">{b.id} · {cName(b.cust)}</AppText>
								</View>
								<Badge status={alt.status} />
							</Pressable>
							<AppText size="sm"><AppText size="sm" weight="bold">{alt.loc}</AppText> · {alt.req || "-"}</AppText>
							<Row gap={8}>
								<AppText size="sm" color="muted" style={{ flex: 1 }}>Tailor {alt.tailor}</AppText>
								<AppText size="sm" weight={late ? "bold" : "regular"} color={late ? "danger" : "muted"}>Due {dfmt(alt.due)}</AppText>
							</Row>
							{alt.status !== "completed" ? (
								<Row>
									{alt.status === "pending" ? <Button label="Start work" variant="ghost" size="sm" flex={1} onPress={() => set(b.id, it.gid, "in_progress")} /> : null}
									<Button label="Mark completed" size="sm" flex={1} onPress={() => set(b.id, it.gid, "completed")} />
								</Row>
							) : null}
						</Card>
					);
				},
				empty: <Empty text="No alterations found" />
			}}
		>
			<Segmented value={tab} onChange={setTab} options={[["all", "All", entries.length], ["pending", "Pending", count("pending")], ["in_progress", "In progress", count("in_progress")], ["completed", "Completed", count("completed")]]} />
			<SearchBox value={q} onChangeText={setQ} placeholder="Booking, customer or garment" />
		</Screen>
	);
}
