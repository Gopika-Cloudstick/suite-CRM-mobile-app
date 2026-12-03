import { Fragment } from "react";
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
		<Card collapsible title="Summary">
			{draft.items.map((it) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return (
					<Fragment key={it.gid}>
						<Kv label={g.size ? `${g.name} · ${g.size}` : g.name} value={money(g.rent)} />
						{it.acc.map((id) => <Kv key={id} label={`  + ${g.acc.find((a) => a.id === id)?.name ?? "Accessory"}`} value={money(accPrice(g, id))} />)}
					</Fragment>
				);
			})}
			{t.acc > 0 ? <Kv label="Accessories total" value={money(t.acc)} /> : null}
			<Kv label="Subtotal" value={money(t.sub)} />
			<Kv label="Discount" value={t.pend ? `${money(t.pend.amount)} waiting for approval` : "- " + money(t.d)} />
			<Kv label={`Tax (${cfg.tax}%)`} value={money(t.tax)} />
			<Kv label="Total to pay" value={money(t.total)} total last />
		</Card>
	);
}
