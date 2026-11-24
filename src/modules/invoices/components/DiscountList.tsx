import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Row, Stack } from "@/common/components/ui/Rows";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { decide } from "../store/discountSlice";

export function DiscountList() {
	const dispatch = useAppDispatch();
	const requests = useAppSelector((s) => s.discounts.requests);
	const [tab, setTab] = useState("pending");
	const rows = requests.filter((d) => d.status === tab);

	return (
		<>
			<ChipRow bleed={false} value={tab} onChange={setTab} options={[["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]]} />
			<Stack>
				{rows.length ? rows.map((d) => (
					<Card key={d.id} style={{ marginTop: 0, gap: 8 }}>
						<Row between><AppText weight="bold" style={{ flex: 1 }}>{d.invoice} · {d.cust}</AppText><Badge status={d.status} /></Row>
						<Row between><AppText size="sm">{d.pct}% · {money(d.amount)}</AppText><AppText size="sm" color="muted">Asked by {d.by}</AppText></Row>
						<AppText size="sm" color="muted">{d.reason}</AppText>
						{d.status === "pending" ? (
							<Row>
								<Button label="Reject" variant="danger" size="sm" flex={1} onPress={() => { dispatch(decide({ id: d.id, status: "rejected" })); toast("Discount rejected"); }} />
								<Button label="Approve" size="sm" flex={1} onPress={() => { dispatch(decide({ id: d.id, status: "approved" })); toast("Discount approved"); }} />
							</Row>
						) : null}
					</Card>
				)) : <Empty text="Nothing here" />}
			</Stack>
		</>
	);
}
