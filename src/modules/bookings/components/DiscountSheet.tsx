import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { DISCOUNT_REASONS } from "@/common/config/appConfig";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { addRequest } from "@/modules/invoices/store/discountSlice";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { discountApplied } from "../store/bookingSlice";
import type { Booking } from "../types/booking.types";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

export function DiscountSheet({ booking: b, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const cust = useCustomers().find((c) => c.id === b.cust)!;
	const [pct, setPct] = useState("");
	const [cat, setCat] = useState("");
	const [reason, setReason] = useState("");
	useOnOpen(visible, () => { setPct(""); setCat(""); setReason(""); });

	const apply = () => {
		const p = +pct;
		if (!(p > 0) || !cat || !b.invoice) return toast("Enter a percent and a reason category");
		const amount = Math.round(b.invoice.sub * p) / 100;
		if (p > cfg.discountLimit) {
			dispatch(addRequest({ id: "d" + Date.now(), invoice: b.invoice.no, cust: cust.name, pct: p, amount, by: cfg.user, reason: DISCOUNT_REASONS.find((r) => r[0] === cat)![1] + (reason ? ": " + reason : ""), status: "pending" }));
			toast("Above your limit: sent for approval");
		} else {
			dispatch(discountApplied({ id: b.id, amount, taxPct: cfg.tax }));
			toast("Discount applied");
		}
		onClose();
	};

	return (
		<Sheet visible={visible} title="Add discount" onClose={onClose}>
			<TextField label="Discount (%)" value={pct} onChange={setPct} keyboard="decimal-pad" hint={`Your limit is ${cfg.discountLimit}%. Above it is sent for approval.`} />
			<SelectField label="Reason category" req value={cat} onChange={setCat} options={DISCOUNT_REASONS} placeholder="Select a category" />
			<TextField label="Reason" value={reason} onChange={setReason} />
			<Button label="Apply" block onPress={apply} />
		</Sheet>
	);
}
