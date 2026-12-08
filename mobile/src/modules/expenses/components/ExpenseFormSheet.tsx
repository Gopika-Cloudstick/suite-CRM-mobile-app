import { expenseSaveOnServer } from "@/common/api/writes";
import { useRef, useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { BankField } from "@/common/components/ui/BankField";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBranch, useCan, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";

import { useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import type { Expense } from "../types/expense.types";
import { CategoryFormSheet } from "./CategoryFormSheet";

interface Props {
	visible: boolean;
	/** The expense being edited; leave out for a new one. */
	expense?: Expense | null;
	onClose: () => void;
}

const NEW = "__new__";

const fromExpense = (e: Expense) => ({ date: e.date, branch: e.branch, cat: e.cat, amount: String(e.amount), mode: e.mode, bank: e.bank ?? "", notes: e.notes });

export function ExpenseFormSheet({ visible, expense, onClose }: Props) {
	const branch = useBranch();
	const scope = useScope();
	const can = useCan();
	const { categories } = useAppSelector((s) => s.expenses);
	const branches = useAppSelector((s) => s.branches.branches);
	const years = useAppSelector((s) => s.branches.years);
	const editing = !!expense;
	const blank = { date: TODAY, branch: branch.id, cat: "", amount: "", mode: "cash", bank: "", notes: "" };
	const [f, setF] = useState(blank);
	const [newCat, setNewCat] = useState(false);
	const saving = useRef(false); // a second tap while saving does nothing, so no duplicate expense
	useOnOpen(visible, () => { setF(expense ? fromExpense(expense) : { ...blank }); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	// Only active categories can be chosen, but an expense keeps the category it already has.
	const options = categories.filter((c) => c.active || c.name === expense?.cat).map((c) => [c.name, c.name] as [string, string]);
	const catOptions = can("Expense", "change") ? [...options, [NEW, "+ New category"] as [string, string]] : options;

	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (!f.date) e.date = "Enter the date";
		else { const blocked = yearBlock(years, f.date); if (blocked) e.date = blocked; }
		if (!f.branch) e.branch = "Select a branch";
		if (!f.cat) e.cat = "Select a category";
		if (!(+f.amount > 0)) e.amount = "Enter an amount above zero";
		// Anything other than cash goes through a bank, and the bank is recorded.
		if (f.mode !== "cash" && !f.bank) e.bank = "Select the bank for this payment";
		return e;
	}, visible);
	const save = () => {
		if (!check()) return;
		const details = { date: f.date, cat: f.cat, amount: Math.round(+f.amount * 100) / 100, mode: f.mode, bank: f.mode === "cash" ? "" : f.bank, branch: f.branch, notes: f.notes.trim(), description: expense?.description };
		if (saving.current) return;
		saving.current = true;
		// The card closes the moment the server accepts the expense; the "Expense added" notice is raised by the save itself.
		void expenseSaveOnServer(details, expense?.id).then((ok) => { if (ok) onClose(); }).finally(() => { saving.current = false; });
	};

	return (
		<>
			<Sheet
				footer={<Button label="Save expense" block onPress={save} />}
				visible={visible}
				title={editing ? "Edit expense " + (expense?.code ?? "") : "Add expense"}
				onClose={onClose}
			>
				<DateField label="Date" req error={errors.date} max={TODAY} value={f.date} onChange={p("date")} />
				<SelectField label="Branch" req error={errors.branch} disabled={!scope.all || editing} value={f.branch} onChange={p("branch")} options={branches.map((b) => [b.id, b.name])} placeholder="Select branch" />
				<SelectField label="Category" req error={errors.cat} value={f.cat} onChange={(v) => (v === NEW ? setNewCat(true) : p("cat")(v))} options={catOptions} placeholder="Select category" />
				<TextField label="Amount" req error={errors.amount} keyboard="decimal-pad" value={f.amount} onChange={(v) => p("amount")(v.replace(/[^\d.]/g, ""))} />
				<SelectField label="Payment mode" value={f.mode} onChange={p("mode")} options={PAY_MODES} />
				{f.mode !== "cash" ? <BankField req error={errors.bank} value={f.bank} onChange={p("bank")} /> : null}
				<TextField label="Remarks" multiline value={f.notes} onChange={p("notes")} />
			</Sheet>
			<CategoryFormSheet visible={newCat} onClose={() => setNewCat(false)} onSaved={(n) => setF((x) => ({ ...x, cat: n }))} />
		</>
	);
}
