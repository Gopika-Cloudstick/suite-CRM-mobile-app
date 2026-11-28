import { useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Row, Stack } from "@/common/components/ui/Rows";
import { useCan, useCfg } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { saveSettings } from "../store/settingsSlice";
import type { AppSettings, BulkRule, BulkStaffType, LateSlab } from "../types/settings.types";

// Same limits and names as the website's Settings page.
type NumKey = "tax" | "advance" | "depositPct" | "maxDiscountPct" | "bufferDays" | "lateGraceDays" | "pickupReminderDays" | "returnReminderDays" | "lateFee" | "lateCap" | "bulkThreshold";
const MAX: Record<NumKey, number> = { tax: 100, advance: 100, depositPct: 100, maxDiscountPct: 100, bufferDays: 365, lateGraceDays: 365, pickupReminderDays: 365, returnReminderDays: 365, lateFee: 1e7, lateCap: 1e7, bulkThreshold: 1000 };
const NAMES: Record<string, string> = { tax: "Tax (%)", advance: "Advance (%)", depositPct: "Security deposit (%)", maxDiscountPct: "Maximum discount on one invoice (%)", bufferDays: "Days between rentals", bulkThreshold: "Bulk booking from (garments)", lateFee: "Daily amount", lateGraceDays: "Grace days", lateCap: "Maximum late fee", pickupReminderDays: "Pickup reminder (days before)", returnReminderDays: "Return reminder (days before)" };

interface Form {
	company: string;
	enforceAdvance: boolean;
	deposit: boolean;
	requireId: boolean;
	bulkRule: BulkRule;
	bulkStaffType: BulkStaffType;
	lateFeeType: AppSettings["lateFeeType"];
	countryCode: string;
	terms: string;
	nums: Record<NumKey, string>;
	slabs: { from: string; to: string; amount: string }[];
}

const fromCfg = (c: AppSettings): Form => ({
	company: c.company, enforceAdvance: c.enforceAdvance, deposit: c.deposit, requireId: c.requireId, bulkRule: c.bulkRule, bulkStaffType: c.bulkStaffType, lateFeeType: c.lateFeeType, countryCode: c.countryCode, terms: c.terms,
	nums: Object.fromEntries((Object.keys(MAX) as NumKey[]).map((k) => [k, String(c[k])])) as Record<NumKey, string>,
	slabs: c.lateSlabs.map((s) => ({ from: String(s.from), to: String(s.to), amount: String(s.amount) }))
});

const slabText = (slabs: LateSlab[]) => (slabs.length ? slabs.map((s) => "day " + s.from + (s.to ? "-" + s.to : "+") + ": " + s.amount).join(", ") : "none");
const BILLING: (keyof AppSettings)[] = ["tax", "advance", "lateFeeType", "lateFee", "lateGraceDays", "lateCap", "lateSlabs", "maxDiscountPct"];

export default function SettingsPage() {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const can = useCan();
	const ro = !can("Setting", "change");
	const [f, setF] = useState<Form>(() => fromCfg(cfg));
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [changes, setChanges] = useState<string[] | null>(null);

	const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
	const setNum = (k: NumKey) => (v: string) => {
		setF((x) => ({ ...x, nums: { ...x.nums, [k]: v.replace(/[^\d.]/g, "") } }));
		setErrors((e) => { if (!e[k]) return e; const n = { ...e }; delete n[k]; return n; });
	};
	const setSlab = (i: number, k: "from" | "to" | "amount") => (v: string) => setF((x) => ({ ...x, slabs: x.slabs.map((s, j) => (j === i ? { ...s, [k]: v.replace(/[^\d.]/g, "") } : s)) }));

	const num = (k: NumKey, hint?: string) => (
		<TextField key={k} label={NAMES[k]} keyboard="decimal-pad" value={f.nums[k]} onChange={setNum(k)} error={errors[k]} hint={hint} disabled={ro} />
	);

	const build = (): AppSettings => ({
		...cfg,
		company: f.company, enforceAdvance: f.enforceAdvance, deposit: f.deposit, requireId: f.requireId, bulkRule: f.bulkRule, bulkStaffType: f.bulkStaffType, lateFeeType: f.lateFeeType, countryCode: f.countryCode.trim(), terms: f.terms,
		tax: +f.nums.tax || 0, advance: +f.nums.advance || 0, depositPct: +f.nums.depositPct || 0, maxDiscountPct: f.nums.maxDiscountPct === "" ? 100 : +f.nums.maxDiscountPct, bufferDays: +f.nums.bufferDays || 0, bulkThreshold: +f.nums.bulkThreshold || 0,
		lateFee: +f.nums.lateFee || 0, lateGraceDays: +f.nums.lateGraceDays || 0, lateCap: +f.nums.lateCap || 0, pickupReminderDays: +f.nums.pickupReminderDays || 0, returnReminderDays: +f.nums.returnReminderDays || 0,
		lateSlabs: f.slabs.map((s) => ({ from: +s.from || 0, to: +s.to || 0, amount: +s.amount || 0 }))
	});

	const apply = (next: AppSettings) => {
		const { company, tax, advance, enforceAdvance, deposit, depositPct, requireId, lateFeeType, lateFee, lateGraceDays, lateCap, lateSlabs, maxDiscountPct, bufferDays, bulkThreshold, bulkRule, bulkStaffType, pickupReminderDays, returnReminderDays, countryCode, terms } = next;
		dispatch(saveSettings({ company, tax, advance, enforceAdvance, deposit, depositPct, requireId, lateFeeType, lateFee, lateGraceDays, lateCap, lateSlabs, maxDiscountPct, bufferDays, bulkThreshold, bulkRule, bulkStaffType, pickupReminderDays, returnReminderDays, countryCode, terms }));
		setChanges(null);
		toast("Settings saved");
	};

	const save = () => {
		const bad: Record<string, string> = {};
		(Object.keys(MAX) as NumKey[]).forEach((k) => {
			const v = f.nums[k];
			if (v === "") return;
			const n = Number(v);
			if (Number.isNaN(n) || n < 0) bad[k] = "Enter a number, zero or more";
			else if (n > MAX[k]) bad[k] = "Cannot be more than " + MAX[k].toLocaleString("en-IN");
		});
		if (f.lateFeeType === "slab") {
			f.slabs.forEach((s, i) => {
				const from = Number(s.from);
				const to = Number(s.to || 0);
				if (!(from >= 1)) bad["slab" + i] = "Slab " + (i + 1) + ": the first late day must be 1 or more";
				else if (to !== 0 && to < from) bad["slab" + i] = "Slab " + (i + 1) + ": the last late day cannot be before the first";
			});
		}
		if (Object.keys(bad).length) {
			setErrors(bad);
			return toast("Check the highlighted settings: " + Object.keys(bad).map((k) => NAMES[k] ?? "Late fee slabs").join(", "));
		}
		setErrors({});
		const next = build();
		// Changes to billing are confirmed first, with exactly what changes; anything else saves straight away.
		const lines = BILLING.filter((k) => JSON.stringify(cfg[k]) !== JSON.stringify(next[k])).map((k) => {
			const show = (c: AppSettings) => (k === "lateSlabs" ? slabText(c.lateSlabs) : k === "lateFeeType" ? (c.lateFeeType === "slab" ? "slabs" : "daily amount") : String(c[k]) + (k === "tax" || k === "advance" || k === "maxDiscountPct" ? "%" : ""));
			const name = k === "lateFeeType" ? "Late fee type" : k === "lateSlabs" ? "Late fee slabs" : NAMES[k];
			return name + ": " + show(cfg) + " to " + show(next);
		});
		if (lines.length) return setChanges(lines);
		apply(next);
	};

	return (
		<>
			<Screen title="Settings" bar={ro ? undefined : <Button label="Save settings" flex={1} onPress={save} />}>
				{ro ? <AppText color="muted">You can view the settings. Only someone who may change them can edit.</AppText> : null}
				<Card title="Company, tax and advance">
					<Stack>
						<TextField label="Company name" value={f.company} onChange={set("company")} disabled={ro} />
						{num("tax", "Applied to rental bills and sales")}
						{num("advance", "Collected when the bill is created")}
						<SelectField label="Advance rule" value={String(f.enforceAdvance)} onChange={(v) => set("enforceAdvance")(v === "true")} options={[["true", "Required: at least the advance % (managers can skip)"], ["false", "Suggestion only"]]} disabled={ro} />
						<SelectField label="Security deposit" value={String(f.deposit)} onChange={(v) => set("deposit")(v === "true")} options={[["true", "On: collected before handing over"], ["false", "Off: not taken at all"]]} disabled={ro} />
						<TextField label={NAMES.depositPct} keyboard="decimal-pad" value={f.nums.depositPct} onChange={setNum("depositPct")} error={errors.depositPct} disabled={ro || !f.deposit} hint={f.deposit ? "Default share of the rental total, 0 for none" : "Turn the security deposit on to use this"} />
						{num("maxDiscountPct", "All discounts on an invoice together; 100 means no extra limit")}
						{num("bufferDays", "Cleaning or alteration buffer around a booking")}
						{num("bulkThreshold", "Auto-assigns a staff member; 0 turns it off")}
						<SelectField label="ID proof for bookings" value={String(f.requireId)} onChange={(v) => set("requireId")(v === "true")} options={[["false", "Optional"], ["true", "Required for every booking"]]} disabled={ro} />
						<SelectField label="Bulk assignment rule" value={f.bulkRule} onChange={(v) => set("bulkRule")(v as BulkRule)} options={[["least_open", "Fewest open bookings"], ["round_robin", "Round robin (longest since last assigned)"]]} disabled={ro} />
						<SelectField label="Assign bulk bookings to" value={f.bulkStaffType} onChange={(v) => set("bulkStaffType")(v as BulkStaffType)} options={[["sales", "Sales staff"], ["manager", "Managers"], ["tailor", "Tailors"], ["accountant", "Accountants"]]} disabled={ro} />
					</Stack>
				</Card>
				<Card title="Late fee">
					<Stack>
						<SelectField label="Late fee type" value={f.lateFeeType} onChange={(v) => set("lateFeeType")(v as AppSettings["lateFeeType"])} options={[["daily", "Daily amount"], ["slab", "Slabs"]]} disabled={ro} />
						{num("lateFee")}
						{num("lateGraceDays")}
						{num("lateCap", "0 means no limit")}
						{f.lateFeeType === "slab" ? (
							<Stack>
								<AppText weight="bold">Slabs</AppText>
								{f.slabs.map((s, i) => (
									<Stack key={i} gap={8}>
										<Row>
											<View style={{ flex: 1 }}><TextField label="From late day" keyboard="number-pad" value={s.from} onChange={setSlab(i, "from")} disabled={ro} /></View>
											<View style={{ flex: 1 }}><TextField label="To late day (0 = open ended)" keyboard="number-pad" value={s.to} onChange={setSlab(i, "to")} disabled={ro} /></View>
										</Row>
										<TextField label="Fee amount" keyboard="decimal-pad" value={s.amount} onChange={setSlab(i, "amount")} error={errors["slab" + i]} disabled={ro} />
									</Stack>
								))}
								{ro ? null : (
									<Row>
										<Button label="Add slab" size="sm" variant="ghost" flex={1} onPress={() => setF((x) => ({ ...x, slabs: [...x.slabs, { from: "1", to: "0", amount: "0" }] }))} />
										{f.slabs.length ? <Button label="Remove last" size="sm" variant="ghost" flex={1} onPress={() => setF((x) => ({ ...x, slabs: x.slabs.slice(0, -1) }))} /> : null}
									</Row>
								)}
							</Stack>
						) : null}
					</Stack>
				</Card>
				<Card title="Reminders">
					<Stack>
						{num("pickupReminderDays")}
						{num("returnReminderDays")}
						<TextField label="WhatsApp country code" placeholder="91" keyboard="number-pad" value={f.countryCode} onChange={set("countryCode")} disabled={ro} />
					</Stack>
				</Card>
				<Card title="Invoice terms and conditions">
					<TextField label="Printed on every invoice" multiline placeholder="Garments must be returned clean..." value={f.terms} onChange={set("terms")} disabled={ro} />
				</Card>
			</Screen>
			<ConfirmSheet
				visible={changes !== null}
				title="Save changes to billing settings?"
				text={"These apply to every new bill from now on (bills already made keep their amounts): " + (changes ?? []).join("; ") + "."}
				label="Save settings"
				danger={false}
				onClose={() => setChanges(null)}
				onConfirm={() => apply(build())}
			/>
		</>
	);
}
