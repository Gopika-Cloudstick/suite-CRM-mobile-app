import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { categoryAdded, categoryRenamed } from "../store/expenseSlice";

interface Props {
	visible: boolean;
	/** The name of the category being renamed; leave out for a new one. */
	category?: string;
	onClose: () => void;
	/** Called with the saved name, so a form that asked for a new category can pick it. */
	onSaved?: (name: string) => void;
}

// Add or rename an expense category. A name is used once, whatever its capitals.
export function CategoryFormSheet({ visible, category, onClose, onSaved }: Props) {
	const dispatch = useAppDispatch();
	const categories = useAppSelector((s) => s.expenses.categories);
	const [name, setName] = useState("");
	useOnOpen(visible, () => setName(category ?? ""));

	const save = () => {
		const n = name.trim();
		if (!n) return toast("Enter the category name");
		if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category)) return toast("This category already exists");
		if (category) dispatch(categoryRenamed({ from: category, to: n }));
		else dispatch(categoryAdded(n));
		onSaved?.(n);
		onClose();
		toast(category ? "Category updated" : "Category " + n + " added");
	};

	return (
		<Sheet visible={visible} title={category ? "Edit category" : "New category"} onClose={onClose} footer={<Button label={category ? "Save" : "Add category"} block onPress={save} />}>
			<TextField label="Category name" req value={name} onChange={setName} />
		</Sheet>
	);
}
