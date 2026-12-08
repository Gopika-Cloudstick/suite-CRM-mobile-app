import { expenseCategorySaveOnServer } from "@/common/api/writes";
import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";

import { useAppSelector } from "@/store/hooks";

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
	const categories = useAppSelector((s) => s.expenses.categories);
	const [name, setName] = useState("");
	useOnOpen(visible, () => setName(category ?? ""));

	const { errors, check } = useFormErrors(() => {
		const n = name.trim();
		if (!n) return { name: "Enter the category name" };
		if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category)) return { name: "This category already exists" };
		return {};
	}, visible);
	const save = () => {
		const n = name.trim();
		if (!check()) return;
		void expenseCategorySaveOnServer(n, category).then((r) => { if (r === undefined) return; onSaved?.(n); onClose(); });
	};

	return (
		<Sheet visible={visible} title={category ? "Edit category" : "New category"} onClose={onClose} footer={<Button label={category ? "Save" : "Add category"} block onPress={save} />}>
			<TextField label="Category name" req error={errors.name} value={name} onChange={setName} />
		</Sheet>
	);
}
