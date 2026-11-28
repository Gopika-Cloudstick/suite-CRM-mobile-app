import { Share } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Kv } from "@/common/components/ui/Kv";
import { Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBranch, useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import type { Booking } from "../types/booking.types";
import { balOf, invTotal, itemRent, paidOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

export function InvoiceSheet({ booking: b, visible, onClose }: Props) {
	const cfg = useCfg();
	const branch = useBranch();
	const garments = useGarments();
	const cust = useCustomers().find((c) => c.id === b.cust)!;
	const inv = b.invoice;
	if (!inv) return null;
	const share = () => Share.share({ message: `${cfg.company} invoice ${inv.no}\nTotal ${money(invTotal(b))}, paid ${money(paidOf(b))}, balance ${money(balOf(b))}` }).catch(() => toast("Could not share"));

	return (
		<Sheet footer={
				<>
					<Row>
						<Button label="Download PDF" icon="download" variant="ghost" flex={1} onPress={() => toast("Invoice PDF is not available in the demo build")} />
						<Button label="Share" icon="chat" flex={1} onPress={share} />
					</Row>
				</>
			} visible={visible} title={"Invoice " + inv.no} onClose={onClose}>
			<Card style={{ marginTop: 0 }}>
				<AppText size="lg" weight="bold">{cfg.company}</AppText>
				<AppText size="sm" color="muted">{branch.address}{"\n"}GST {branch.gst}</AppText>
				<Kv label="Bill to" value={cust.name} />
				<Kv label="Date" value={dfmt(inv.date)} />
				{b.items.filter((i) => i.status !== "removed").map((it) => {
					const g = garments.find((x) => x.id === it.gid)!;
					return <Kv key={it.gid} label={g.name} value={money(itemRent(it, g))} />;
				})}
				<Kv label="Subtotal" value={money(inv.sub)} />
				<Kv label="Tax" value={money(inv.tax)} />
				<Kv label="Total" value={money(invTotal(b))} total />
				<Kv label="Paid" value={money(paidOf(b))} />
				<Kv label="Balance" value={money(balOf(b))} last />
			</Card>
		</Sheet>
	);
}
