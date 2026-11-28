import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useCfg } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { nextVoucher, voucherCreated } from "../store/expenseSlice";
import type { Expense } from "../types/expense.types";

interface Props {
	expense: Expense | null;
	onClose: () => void;
	/** Called with the new voucher's expense id once it is created. */
	onCreated?: (id: string) => void;
}

// A payment voucher is raised for an expense on its own: authorised by someone (the user, when none is chosen), with the
// reference of the payment. The number is generated.
export function VoucherCreateSheet({ expense, onClose, onCreated }: Props) {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const staff = useAppSelector((s) => s.staff.staff);
	const all = useAppSelector((s) => s.expenses.expenses);
	const [by, setBy] = useState("");
	const [details, setDetails] = useState("");
	useOnOpen(!!expense, () => { setBy(cfg.user); setDetails(""); });

	// People of the expense's branch, plus the head-office accounts that work across branches.
	const people = staff.filter((s) => s.active && expense && (s.branch === expense.branch || s.branch === ""));
	const names = [...new Set([cfg.user, ...people.map((s) => s.name)])];

	const create = () => {
		if (!expense) return;
		const no = nextVoucher(all);
		dispatch(voucherCreated({ id: expense.id, voucher: { no, date: TODAY, by: by || cfg.user, details: details.trim() } }));
		onCreated?.(expense.id);
		onClose();
		toast("Voucher " + no + " created");
	};

	return (
		<Sheet visible={!!expense} title="Create voucher" onClose={onClose} footer={<Button label="Create voucher" block onPress={create} />}>
			<AppText color="muted">Create a payment voucher for this expense, authorised by the person selected below (you, if none is chosen). The voucher number is generated automatically.</AppText>
			<SelectField label="Authorised by" value={by} onChange={setBy} options={names.map((n) => [n, n === cfg.user ? n + " (me)" : n])} />
			<TextField label="Payment details (reference, transaction or cheque no.)" value={details} onChange={setDetails} />
		</Sheet>
	);
}
