import { discountAddOnServer } from "@/common/api/writes";
import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { DISCOUNT_REASONS } from "@/common/config/appConfig";
import { useCfg, useDiscountRights } from "@/common/hooks/useLookups";
import { discountPct, resolveDiscount, round2 } from "@/common/utils/discount";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import type { Booking } from "../types/booking.types";
import { balOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

export function DiscountSheet({ booking: b, visible, onClose }: Props) {
	const years = useAppSelector((s) => s.branches.years);
	const cfg = useCfg();
	const { limit } = useDiscountRights();
	const pending = useAppSelector((s) => s.discounts.requests);
	const [mode, setMode] = useState<"percent" | "amount">("percent");
	const [value, setValue] = useState("");
	const [cat, setCat] = useState("");
	const [reason, setReason] = useState("");
	const [care, setCare] = useState("");
	useOnOpen(visible, () => { setMode("percent"); setValue(""); setCat(""); setReason(""); setCare(""); });

	const inv = b.invoice;
	const { errors, check } = useFormErrors(() => {
		const v = Number(value);
		const e: Record<string, string> = {};
		if (!(v > 0)) e.value = "Enter the discount";
		else if (mode === "percent" && v > 100) e.value = "The discount cannot be more than 100%";
		if (!cat) e.cat = "Select a reason category";
		if (!reason.trim()) e.reason = "Enter the reason for the discount";
		return e;
	}, visible);
	const sub = inv?.sub ?? 0;
	// What the person may still give: their limit, less what is already on this invoice and what is already waiting for approval.
	const given = discountPct(sub, inv?.discount ?? 0) + pending.filter((d) => d.invoice === inv?.no && d.status === "pending").reduce((s, d) => s + d.pct, 0);
	const free = Math.max(0, round2(limit - given));
	const balance = inv ? balOf(b) : 0;

	const apply = () => {
		const v = Number(value);
		if (!inv) return;
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		if (inv.status !== "active") return toast("A cancelled or closed invoice cannot be discounted");
		if (balance <= 0) return toast("The invoice is fully paid, so a discount cannot be added");
		// Every missing or invalid field is highlighted together.
		if (!check()) return;
		const amount = resolveDiscount(sub - inv.discount, mode, v, cfg.tax);
		if (amount <= 0) return toast("There is nothing left to discount on this invoice");
		// The discount lowers what is owed, tax included. It cannot be more than what is still owed.
		const reduction = mode === "amount" ? Math.min(v, round2(amount * (1 + cfg.tax / 100)) ) : round2(amount * (1 + cfg.tax / 100));
		if (reduction > balance + 0.005) return toast("The discount is more than the balance due of " + money(balance));
		const pct = round2(discountPct(sub, amount));
		// All discounts on an invoice together, applied and waiting, stay within the maximum set in Settings.
		if (cfg.maxDiscountPct < 100 && given + pct > cfg.maxDiscountPct + 0.0001) return toast("Discounts on one invoice cannot be more than " + cfg.maxDiscountPct + "% (" + round2(given) + "% is already used or waiting)");
		// The server decides: within the person's limit it is applied, above it, it waits for approval.
		void discountAddOnServer(inv.no, { mode, entered: v, pct, amount, reason: reason.trim(), careOf: care.trim(), category: cat }).then((r) => { if (r !== undefined) onClose(); });
	};

	return (
		<Sheet footer={
				<>
					<Button label="Apply" block onPress={apply} />
				</>
			} visible={visible} title="Add discount" onClose={onClose}>
			<SelectField label="Discount type" value={mode} onChange={(v) => { setMode(v as "percent" | "amount"); setValue(""); }} options={[["percent", "Percent (%)"], ["amount", "Fixed amount (₹, tax included)"]]} />
			<TextField label={mode === "percent" ? "Discount (%)" : "Discount (₹)"} req error={errors.value} value={value} onChange={(v) => setValue(v.replace(/[^\d.]/g, ""))} keyboard="decimal-pad" hint={`You can still give ${free}% (your limit is ${limit}%, ${round2(given)}% is already used or waiting). Above it is sent for approval.`} />
			<TextField label="Care of" value={care} onChange={setCare} hint="Who the discount is given in the name of (optional)" />
			<SelectField label="Reason category" req error={errors.cat} value={cat} onChange={setCat} options={DISCOUNT_REASONS} placeholder="Select a category" />
			<TextField label="Reason" req error={errors.reason} value={reason} onChange={setReason} />
		</Sheet>
	);
}
