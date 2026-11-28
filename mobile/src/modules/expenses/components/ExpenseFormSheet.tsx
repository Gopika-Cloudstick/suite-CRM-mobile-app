import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { BANKS, PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBranch, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addExpense, nextVoucher, updateExpense } from "../store/expenseSlice";
import type { Expense } from "../types/expense.types";

interface Props {
	visible: boolean;
	/** The expense being edited; leave out for a new one. */
	expense?: Expense | null;
	onClose: () => void;
}

const fromExpense = (e: Expense) => ({ date: e.date, branch: e.branch, cat: e.cat, amount: String(e.amount), mode: e.mode, bank: e.bank ?? "", notes: e.notes });

export function ExpenseFormSheet({ visible, expense, onClose }: Props) {
	const dispatch = useAppDispatch();
	const branch = useBranch();
	const scope = useScope();
	const { expenses, categories } = useAppSelector((s) => s.expenses);
	const branches = useAppSelector((s) => s.branches.branches);
	const editing = !!expense;
	const blank = { date: TODAY, branch: branch.id, cat: "", amount: "", mode: "cash", bank: "", notes: "" };
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => { setF(expense ? fromExpense(expense) : { ...blank }); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		if (!f.branch) return toast("Select a branch");
		if (!f.cat) return toast("Select a category");
		if (!(+f.amount > 0)) return toast("Enter an amount greater than zero");
		// Anything other than cash goes through a bank, and the bank is recorded.
		if (f.mode !== "cash" && !f.bank) return toast("Select the bank for this payment");
		const details = { date: f.date, cat: f.cat, amount: +f.amount, mode: f.mode, bank: f.mode === "cash" ? "" : f.bank, branch: f.branch, notes: f.notes.trim() };
		if (expense) dispatch(updateExpense({ id: expense.id, changes: details }));
		else dispatch(addExpense({ id: "x" + Date.now(), voucher: nextVoucher(expenses), ...details }));
		onClose();
		toast(editing ? "Expense updated" : "Expense saved");
	};

	return (
		<Sheet footer={
				<>
					<Button label={editing ? "Save changes" : "Save expense"} block onPress={save} />
				</>
			} visible={visible} title={editing ? "Edit expense " + (expense?.voucher ?? "") : "Add expense"} onClose={onClose}>
			<DateField label="Date" req max={TODAY} value={f.date} onChange={p("date")} />
			<SelectField label="Branch" req disabled={scope.isBound} value={f.branch} onChange={p("branch")} options={branches.map((b) => [b.id, b.name])} />
			<SelectField label="Category" req value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
			<TextField label="Amount" req keyboard="decimal-pad" value={f.amount} onChange={(v) => p("amount")(v.replace(/[^\d.]/g, ""))} />
			<SelectField label="Payment mode" value={f.mode} onChange={p("mode")} options={PAY_MODES} />
			{f.mode !== "cash" ? <SelectField label="Bank" req value={f.bank} onChange={p("bank")} options={BANKS.map((b) => [b, b])} placeholder="Select bank" /> : null}
			<TextField label="Remarks" multiline value={f.notes} onChange={p("notes")} />
		</Sheet>
	);
}
