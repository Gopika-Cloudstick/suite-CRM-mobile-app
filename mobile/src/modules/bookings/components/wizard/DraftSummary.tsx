import { Card } from "@/common/components/ui/Card";
import { Kv } from "@/common/components/ui/Kv";
import { useBranch, useCfg, useDiscountRights, useGarments } from "@/common/hooks/useLookups";
import { money } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import type { BookingDraft } from "../../types/booking.types";
import { accPrice } from "../../utils/bookingMath";
import { nbTotals } from "../../utils/draftMath";

export function DraftSummary({ draft }: { draft: BookingDraft }) {
	const cfg = useCfg();
	const garments = useGarments();
	const branches = useAppSelector((s) => s.branches.branches);
	const fallback = useBranch();
	const { limit } = useDiscountRights();
	const t = nbTotals(draft, garments, cfg, branches.find((b) => b.id === draft.branch) ?? fallback, limit);
	return (
		<Card title="Summary">
			{draft.items.map((it) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return <Kv key={it.gid} label={g.name} value={money(g.rent + it.acc.reduce((a, id) => a + accPrice(g, id), 0))} />;
			})}
			<Kv label="Subtotal" value={money(t.sub)} />
			<Kv label="Discount" value={t.pend ? `${money(t.pend.amount)} waiting for approval` : "- " + money(t.d)} />
			<Kv label={`Tax (${cfg.tax}%)`} value={money(t.tax)} />
			<Kv label="Total to pay" value={money(t.total)} total last />
		</Card>
	);
}
