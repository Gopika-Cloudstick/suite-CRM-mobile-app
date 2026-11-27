import { useState } from "react";
import { View } from "react-native";

import { Screen } from "@/common/components/layout/Screen";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Stack } from "@/common/components/ui/Rows";
import { useCfg } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { saveSettings } from "../store/settingsSlice";
import type { AppSettings } from "../types/settings.types";

export default function SettingsPage() {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const [f, setF] = useState({ company: cfg.company, tax: String(cfg.tax), advance: String(cfg.advance), enforceAdvance: cfg.enforceAdvance, deposit: cfg.deposit, depositPct: String(cfg.depositPct), requireId: cfg.requireId, lateFeeType: cfg.lateFeeType, lateFee: String(cfg.lateFee), remindersOn: cfg.remindersOn, paymentAlerts: cfg.paymentAlerts, countryCode: cfg.countryCode, terms: cfg.terms });
	const [confirm, setConfirm] = useState(false);
	const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		const next: Partial<AppSettings> = { company: f.company, tax: +f.tax || 0, advance: +f.advance || 0, enforceAdvance: f.enforceAdvance, deposit: f.deposit, depositPct: +f.depositPct || 0, requireId: f.requireId, lateFeeType: f.lateFeeType, lateFee: +f.lateFee || 0, remindersOn: f.remindersOn, paymentAlerts: f.paymentAlerts, countryCode: f.countryCode, terms: f.terms };
		dispatch(saveSettings(next));
		setConfirm(false);
		toast("Settings saved");
	};

	return (
		<>
			<Screen title="Settings">
				<Card title="Company, tax and advance">
					<Stack>
						<TextField label="Company name" value={f.company} onChange={set("company")} />
						<TextField label="Tax (%)" keyboard="decimal-pad" value={f.tax} onChange={set("tax")} />
						<TextField label="Advance (%)" keyboard="decimal-pad" value={f.advance} onChange={set("advance")} />
						<SelectField label="Advance rule" value={String(f.enforceAdvance)} onChange={(v) => set("enforceAdvance")(v === "true")} options={[["true", "Required"], ["false", "Suggested only"]]} />
						<SwitchRow label="Security deposit" value={f.deposit} onChange={set("deposit")} />
						<TextField label="Security deposit (%)" keyboard="decimal-pad" value={f.depositPct} onChange={set("depositPct")} />
						<SwitchRow label="ID proof required for bookings" value={f.requireId} onChange={set("requireId")} />
					</Stack>
				</Card>
				<Card title="Late fee">
					<Stack>
						<SelectField label="Late fee type" value={f.lateFeeType} onChange={(v) => set("lateFeeType")(v as AppSettings["lateFeeType"])} options={[["daily", "Per day"], ["slab", "Slabs"]]} />
						<TextField label="Fee per late day (₹)" keyboard="decimal-pad" value={f.lateFee} onChange={set("lateFee")} />
					</Stack>
				</Card>
				<Card title="Reminders">
					<SwitchRow label="Return reminders" value={f.remindersOn} onChange={set("remindersOn")} />
					<SwitchRow label="Payment alerts" value={f.paymentAlerts} onChange={set("paymentAlerts")} />
					<TextField label="WhatsApp country code" placeholder="91" keyboard="number-pad" value={f.countryCode} onChange={set("countryCode")} />
				</Card>
				<Card title="Invoice terms and conditions">
					<TextField label="Printed on every invoice" multiline placeholder="Garments must be returned clean..." value={f.terms} onChange={set("terms")} />
				</Card>
				<View style={{ marginTop: 12 }}><Button label="Save changes" block onPress={() => setConfirm(true)} /></View>
			</Screen>
			<ConfirmSheet visible={confirm} title="Save changes to billing settings?" text="Tax, advance, deposit and late fee changes apply to every new booking." label="Save changes" danger={false} onClose={() => setConfirm(false)} onConfirm={save} />
		</>
	);
}
