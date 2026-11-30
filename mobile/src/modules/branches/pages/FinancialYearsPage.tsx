import { useMemo, useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Banner } from "@/common/components/ui/Feedback";
import { DateField, TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { ListItem, Stack } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCan, useUser } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addYear, setYearLock, updateYear } from "../store/branchSlice";
import type { FinancialYear } from "../types/branch.types";
import { nextYear, periodOf, yearFor, yearProblem } from "../utils/financialYear";

const PERIOD = { active: ["Active", "success"], upcoming: ["Upcoming", "info"], ended: ["Ended", "muted"] } as const;
const stamp = (at: string) => dfmt(at.slice(0, 10)) + (at.length > 10 ? ", " + at.slice(11) : "");

export default function FinancialYearsPage() {
	const dispatch = useAppDispatch();
	const user = useUser();
	const can = useCan();
	const years = useAppSelector((s) => s.branches.years);
	const bookings = useAppSelector((s) => s.bookings.bookings);
	const sales = useAppSelector((s) => s.sales.sales);
	const expenses = useAppSelector((s) => s.expenses.expenses);
	const isSuperAdmin = useAppSelector((s) => s.staff.staff.find((x) => x.id === s.settings.userId)?.role === "Super Admin");
	const mayChange = can("Financial year", "change");

	const [form, setForm] = useState<"" | "add" | "edit">("");
	const [f, setF] = useState({ label: "", start: "", end: "" });
	const [err, setErr] = useState("");
	const [openId, setOpenId] = useState("");
	const [lockId, setLockId] = useState("");
	const [unlockId, setUnlockId] = useState("");
	const [typed, setTyped] = useState("");
	const open = years.find((y) => y.id === openId);
	const target = years.find((y) => y.id === (lockId || unlockId));
	const active = yearFor(years);
	const sorted = useMemo(() => years.slice().sort((a, b) => b.start.localeCompare(a.start)), [years]);

	// A year holds records once any booking, sale or expense is dated inside it; its label is then fixed.
	const hasRecords = (y: FinancialYear) => [...bookings.map((b) => b.booked), ...sales.map((s) => s.date), ...expenses.map((e) => e.date)].some((d) => d >= y.start && d <= y.end);

	useOnOpen(form !== "", () => setErr(""));
	useOnOpen(!!lockId, () => setTyped(""));

	const startAdd = () => { setF(nextYear(years)); setForm("add"); };
	const startEdit = (y: FinancialYear) => { setF({ label: y.label, start: y.start, end: y.end }); setOpenId(y.id); setForm("edit"); };

	const save = () => {
		const why = yearProblem(f, years, form === "edit" ? openId : undefined);
		if (why) return setErr(why);
		if (form === "edit") dispatch(updateYear({ id: openId, label: f.label.trim(), start: f.start, end: f.end, by: user }));
		else dispatch(addYear({ id: "f" + Date.now(), label: f.label.trim(), start: f.start, end: f.end, locked: false, by: user }));
		toast(form === "edit" ? "Financial year updated" : "Financial year created");
		setForm("");
	};

	const lock = () => {
		if (!target) return;
		if (typed.trim() !== target.label) return toast("Type the year label to confirm");
		dispatch(setYearLock({ id: target.id, locked: true, reason: "", by: user }));
		setLockId("");
		toast("Financial year locked");
	};

	return (
		<>
			<Screen
				title="Financial Year"
				fab={mayChange ? { label: "Add year", onPress: startAdd } : undefined}
				list={{
					data: sorted,
					joined: true,
					keyOf: (y) => y.id,
					render: (y) => {
						const [pl, pc] = PERIOD[periodOf(y)];
						return (
							<ListItem
								title={y.label}
								subtitle={`${dfmt(y.start)} → ${dfmt(y.end)}`}
								right={<><Pill label={pl} color={pc} /><Pill label={y.locked ? "Locked" : "Open"} color={y.locked ? "statusRetired" : "success"} /></>}
								onPress={() => setOpenId(y.id)}
							/>
						);
					}
				}}
			>
				<Card>
					<AppText weight="bold">Active financial year</AppText>
					<AppText size="sm" color="muted" style={{ marginBottom: 8 }}>New bills, sales, bookings and expenses are recorded in the year that contains today&apos;s date. A locked year rejects every change to money records.</AppText>
					{active ? <Pill label={`FY ${active.label} (${dfmt(active.start)} to ${dfmt(active.end)})${active.locked ? " - Locked" : ""}`} color={active.locked ? "warning" : "success"} /> : <Pill label="No active financial year" color="danger" />}
				</Card>
				{!active ? <View style={{ marginTop: 12 }}><Banner color="danger" title="Billing is blocked" text="Billing, sales and expenses are blocked until a financial year covers today." /></View> : null}
			</Screen>

			<Sheet
				visible={!!open && form === ""}
				title={open ? "Financial year " + open.label : ""}
				onClose={() => setOpenId("")}
				footer={open && mayChange ? (
					<>
						{!open.locked ? <Button label="Edit" variant="ghost" block onPress={() => startEdit(open)} /> : null}
						{!open.locked ? <Button label="Lock year" variant="danger" block onPress={() => { setLockId(open.id); setOpenId(""); }} /> : isSuperAdmin ? <Button label="Unlock" block onPress={() => { setUnlockId(open.id); setOpenId(""); }} /> : <AppText size="xs" color="muted" align="center">Only the Super Admin can unlock a year.</AppText>}
					</>
				) : undefined}
			>
				{open ? (
					<Stack>
						<KvList rows={[
							["Financial year", open.label],
							["Starts", dfmt(open.start)],
							["Ends", dfmt(open.end)],
							["Period", PERIOD[periodOf(open)][0]],
							["Status", open.locked ? "Locked" : "Open"]
						]} />
						{open.locked ? <AppText size="sm" color="muted">Nothing can be added, edited, cancelled or deleted in this year&apos;s bills, payments, discounts, sales and expenses.</AppText> : null}
						{open.log?.length ? (
							<>
								<AppText weight="bold">Activity</AppText>
								{open.log.slice().reverse().map((l, i) => (
									<View key={i} style={{ gap: 2 }}>
										<AppText size="sm" weight="semibold">{l.action === "created" ? "Created" : l.action === "updated" ? "Dates or label changed" : l.action === "locked" ? "Locked" : "Unlocked"} by {l.by}</AppText>
										<AppText size="xs" color="muted">{stamp(l.at)}{l.reason ? " · " + l.reason : ""}</AppText>
									</View>
								))}
							</>
						) : null}
					</Stack>
				) : null}
			</Sheet>

			<Sheet footer={<Button label={form === "edit" ? "Save changes" : "Create"} block onPress={save} />} visible={form !== ""} title={form === "edit" ? "Edit financial year" : "Add financial year"} onClose={() => setForm("")}>
				{(() => {
					const fixed = form === "edit" && !!open && hasRecords(open);
					return <TextField label="Label" req placeholder={nextYear(years).label} value={f.label} onChange={(v) => { setF({ ...f, label: v }); setErr(""); }} disabled={fixed} hint={fixed ? "Fixed because this year already has numbered records. You can still change the dates." : undefined} />;
				})()}
				<DateField label="Start date" req value={f.start} max={f.end || undefined} onChange={(v) => { setF({ ...f, start: v }); setErr(""); }} />
				<DateField label="End date" req value={f.end} min={f.start || undefined} onChange={(v) => { setF({ ...f, end: v }); setErr(""); }} />
				{err ? <AppText size="sm" color="danger" accessibilityRole="alert">{err}</AppText> : null}
			</Sheet>

			<Sheet footer={<Button label="Lock year" variant="danger" block onPress={lock} />} visible={!!lockId} title={"Lock financial year " + (target?.label ?? "")} onClose={() => setLockId("")}>
				<AppText color="muted">Locking rejects every change to this year&apos;s bills, payments, discounts, sales and expenses: nothing can be added, edited, cancelled or deleted in it. Only the Super Admin can unlock it again, with a reason that is recorded.</AppText>
				<TextField label={"Type " + (target?.label ?? "") + " to confirm"} value={typed} onChange={setTyped} />
			</Sheet>

			<ReasonSheet
				visible={!!unlockId}
				title={"Unlock financial year " + (target?.label ?? "")}
				text="Unlocking lets money records of this year be changed again. The reason, your name and the time are kept in the activity log."
				label="Unlock year"
				onClose={() => setUnlockId("")}
				onConfirm={(reason) => { if (target) dispatch(setYearLock({ id: target.id, locked: false, reason, by: user })); setUnlockId(""); toast("Financial year unlocked"); }}
			/>
		</>
	);
}
