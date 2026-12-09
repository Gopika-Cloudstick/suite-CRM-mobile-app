import { useEffect, useState } from "react";

import { api } from "@/common/api/client";

import { AppText } from "@/common/components/ui/AppText";
import { Card } from "@/common/components/ui/Card";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { Flex, Row, Stack } from "@/common/components/ui/Rows";
import { useInScope } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { askedOn, dateReport, staffReport, type ReportGroup } from "../utils/discountReport";

type ServedRow = ReturnType<typeof staffReport>[number];
const fromServer = (r: any): ServedRow => ({
	name: String(r.staff_name ?? ""),
	count: Number(r.discounts_count) || 0,
	approved: Number(r.approved_count) || 0,
	approvedAmount: Number(r.total_amount) || 0,
	pending: Number(r.pending_count) || 0,
	pendingAmount: Number(r.pending_amount) || 0,
	rejected: Number(r.rejected_count) || 0,
	avg: Number(r.avg_percent) || 0,
	max: Number(r.max_percent) || 0,
	limit: Number(r.max_allowed_percent) || 0
});

/** Staff-wise and date-wise discount figures, over the requests asked in the chosen days. */
export function DiscountReport() {
	const requests = useAppSelector((s) => s.discounts.requests);
	const bookings = useAppSelector((s) => s.bookings.bookings);
	const staff = useAppSelector((s) => s.staff.staff);
	const maxDefault = useAppSelector((s) => s.settings.discountLimit);
	const inBranch = useInScope();
	const [kind, setKind] = useState("staff");
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [group, setGroup] = useState<ReportGroup>("daily");

	const list = requests.filter((d) => inBranch(bookings.find((x) => x.invoice?.no === d.invoice)?.branch) && (!from || askedOn(d) >= from) && (!to || askedOn(d) <= to));
	// A person's limit: Admin has none; the rest have their own maximum.
	const limitOf = (name: string) => {
		const p = staff.find((x) => x.name === name);
		return p ? (p.role === "Admin" || p.role === "Super Admin" ? 100 : p.maxDiscount) : list.find((d) => d.by === name)?.limit ?? maxDefault;
	};
	// The staff-wise figures come from the server, as on the website, so both always list the same people and counts.
	// The on-phone figures are only the fallback when the server cannot be reached.
	const [served, setServed] = useState<ServedRow[] | null>(null);
	useEffect(() => {
		if (kind !== "staff") return;
		let live = true;
		api.get("/discount/report", { from, to }).then((r) => { if (live) setServed(Array.isArray(r?.data) ? (r.data as any[]).map(fromServer) : null); }).catch(() => { if (live) setServed(null); });
		return () => { live = false; };
	}, [kind, from, to]);
	const staffRows = served ?? staffReport(list, limitOf);
	const label = (p: string) => (group === "weekly" ? "Week of " + dfmt(p) : group === "monthly" ? p : dfmt(p));

	return (
		<>
			<Segmented value={kind} onChange={setKind} options={[["staff", "Staff-wise"], ["date", "Date-wise"]]} />
			<Stack>
				<Row top>
					<Flex><DateField label="From" max={to || undefined} value={from} onChange={setFrom} /></Flex>
					<Flex><DateField label="To" min={from || undefined} value={to} onChange={setTo} /></Flex>
				</Row>
				{kind === "date" ? <SelectField label="Group by" value={group} onChange={(v) => setGroup(v as ReportGroup)} options={[["daily", "Daily"], ["weekly", "Weekly (week starting)"], ["monthly", "Monthly"]]} /> : null}
			</Stack>
			<Stack>
				{kind === "staff" ? (
					staffRows.map((r) => (
						<Card key={r.name} title={r.name} style={{ marginTop: 12 }}>
							<Kv label="Discounts" value={r.count} />
							<Kv label="Approved" value={r.approved} />
							<Kv label="Approved Amount" value={money(r.approvedAmount)} />
							<Kv label="Pending Count" value={r.pending} />
							<Kv label="Pending Amount" value={money(r.pendingAmount)} />
							<Kv label="Rejected" value={r.rejected} />
							<Kv label="Avg % (approved)" value={r.avg + "%"} />
							<Kv label="Highest requested" value={r.max + "%"} />
							<Kv label="Staff limit" value={r.limit + "%"} last />
						</Card>
					))
				) : (
					dateReport(list, group).map((r) => (
						<Card key={r.period} title={label(r.period)} style={{ marginTop: 12 }}>
							<Kv label="Requests" value={r.count} />
							<Kv label="Approved" value={r.approved} />
							<Kv label="Approved Amount" value={money(r.approvedAmount)} />
							<Kv label="Pending Count" value={r.pending} />
							<Kv label="Pending Amount" value={money(r.pendingAmount)} />
							<Kv label="Rejected" value={r.rejected} />
							<Kv label="Avg % (approved)" value={r.avg + "%"} last />
						</Card>
					))
				)}
				{(kind === "staff" ? staffRows : dateReport(list, group)).length === 0 ? <Empty text="No discounts in this period" /> : null}
			</Stack>
			<AppText size="xs" color="muted" style={{ marginTop: 12 }}>Counted by the day each request was asked.</AppText>
		</>
	);
}
