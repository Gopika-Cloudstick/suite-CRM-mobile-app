import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Flex, Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES } from "@/common/config/appConfig";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { PhotoField } from "@/modules/inventory/components/GarmentVisuals";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addSaleCategory, adjustStock, updateSaleCategory } from "../store/saleSlice";
import type { Product, SaleCategory } from "../types/sale.types";

interface SheetProps {
	visible: boolean;
	onClose: () => void;
}

export interface SaleFilters {
	branch: string;
	cat: string;
	staff: string;
	mode: string;
	status: string;
	from: string;
	to: string;
}

export const blankSaleFilters: SaleFilters = { branch: "", cat: "", staff: "", mode: "", status: "", from: "", to: "" };

export function SaleFiltersSheet({ visible, onClose, value, onApply }: SheetProps & { value: SaleFilters; onApply: (f: SaleFilters) => void }) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const categories = useAppSelector((s) => s.sales.categories);
	const staff = useAppSelector((s) => s.staff.staff);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	const names = [...new Set(staff.map((x) => x.name))].sort((a, b) => a.localeCompare(b));
	return (
		<Sheet
			visible={visible}
			title="Filter sales"
			onClose={onClose}
			footer={
				<Row>
					<Flex><Button label="Clear" variant="ghost" block onPress={() => { onApply(blankSaleFilters); onClose(); }} /></Flex>
					<Flex><Button label="Apply" block onPress={() => { onApply(f); onClose(); }} /></Flex>
				</Row>
			}
		>
			{scope.all ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF({ ...f, branch: v })} options={branches.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
			<SelectField label="Category" value={f.cat} onChange={(v) => setF({ ...f, cat: v })} options={categories.map((c) => [c.name, c.name])} placeholder="All categories" />
			<SelectField label="Staff" value={f.staff} onChange={(v) => setF({ ...f, staff: v })} options={names.map((n) => [n, n])} placeholder="All staff" />
			<SelectField label="Payment mode" value={f.mode} onChange={(v) => setF({ ...f, mode: v })} options={PAY_MODES} placeholder="All payment modes" />
			<SelectField label="Status" value={f.status} onChange={(v) => setF({ ...f, status: v })} options={[["completed", "Completed"], ["cancelled", "Cancelled"]]} placeholder="All statuses" />
			<DateField label="From" max={f.to || undefined} value={f.from} onChange={(v) => setF({ ...f, from: v })} />
			<DateField label="To" min={f.from || undefined} value={f.to} onChange={(v) => setF({ ...f, to: v })} />
		</Sheet>
	);
}

/** Adds a category for products, or (with `category`) changes one: its name and photo. */
export function SaleCategorySheet({ visible, onClose, onAdded, category }: SheetProps & { onAdded?: (name: string) => void; category?: SaleCategory | null }) {
	const dispatch = useAppDispatch();
	const categories = useAppSelector((s) => s.sales.categories);
	const [name, setName] = useState("");
	const [image, setImage] = useState<string | undefined>();
	useOnOpen(visible, () => { setName(category?.name ?? ""); setImage(category?.image); });
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!n) return toast("Enter a name");
		if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category?.name)) return toast("This category already exists, pick it from the list");
		if (category) {
			dispatch(updateSaleCategory({ name: category.name, to: n, image: image ?? "" }));
			toast("Category updated");
		} else {
			dispatch(addSaleCategory({ name: n, image }));
			onAdded?.(n);
			toast("Category added");
		}
		onClose();
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={category ? "Edit category" : "Add category"} onClose={onClose}>
			<PhotoField label="Category photo" value={image} onChange={setImage} />
			<TextField label="Name" req autoCapitalize="words" value={name} onChange={(v) => setName(toTitleCase(v))} onSubmit={save} />
		</Sheet>
	);
}

/** Adds to or takes from the stock of a product, with a note of why (restock, damaged, count correction). */
export function StockSheet({ visible, onClose, product }: SheetProps & { product: Product }) {
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const [qty, setQty] = useState("");
	const [note, setNote] = useState("");
	const [error, setError] = useState("");
	useOnOpen(visible, () => { setQty(""); setNote(""); setError(""); });
	const save = () => {
		const n = Number(qty);
		if (qty === "" || !Number.isInteger(n) || n === 0) return setError("Enter the quantity as a whole number, not 0");
		if (product.stock + n < 0) return setError(`Only ${product.stock} in stock, it cannot go below 0`);
		dispatch(adjustStock({ id: product.id, delta: n, note: note.trim(), by: user }));
		onClose();
		toast("Stock updated");
	};
	return (
		<Sheet footer={<Button label="Update stock" block onPress={save} />} visible={visible} title={"Update stock: " + product.name} onClose={onClose}>
			<TextField label="Existing stock" value={String(product.stock)} onChange={() => undefined} disabled />
			<TextField label="Quantity to add" req keyboard="numbers-and-punctuation" placeholder="Enter quantity (use - to take away)" value={qty} onChange={(v) => { setQty(v.replace(/[^\d-]/g, "")); setError(""); }} error={error} />
			<TextField label="Note" placeholder="restock, damaged, count correction" value={note} onChange={setNote} />
			<AppText size="xs" color="muted">Use a minus sign to take stock away, for example -2.</AppText>
		</Sheet>
	);
}
