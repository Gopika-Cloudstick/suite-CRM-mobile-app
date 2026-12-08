import { productStockOnServer, saleCategorySaveOnServer } from "@/common/api/writes";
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

import { useFormErrors } from "@/common/hooks/useFormErrors";
import { PhotoField } from "@/modules/inventory/components/GarmentVisuals";
import { useAppSelector } from "@/store/hooks";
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
	const categories = useAppSelector((s) => s.sales.categories);
	const [name, setName] = useState("");
	const [image, setImage] = useState<string | undefined>();
	useOnOpen(visible, () => { setName(category?.name ?? ""); setImage(category?.image); });
	const { errors, check } = useFormErrors(() => {
		const n = toTitleCase(name.trim());
		if (!n) return { name: "Enter a name" };
		if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category?.name)) return { name: "This category already exists, pick it from the list" };
		return {};
	}, visible);
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!check()) return;
		void saleCategorySaveOnServer(n, image, category?.name).then((r) => {
			if (r === undefined) return;
			if (!category) onAdded?.(n);
			onClose();
		});
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={category ? "Edit category" : "Add category"} onClose={onClose}>
			<PhotoField label="Category photo" value={image} onChange={setImage} />
			<TextField label="Name" req error={errors.name} autoCapitalize="words" value={name} onChange={(v) => setName(toTitleCase(v))} onSubmit={save} />
		</Sheet>
	);
}

/** Adds to or takes from the stock of a product, with a note of why (restock, damaged, count correction). */
export function StockSheet({ visible, onClose, product }: SheetProps & { product: Product }) {
	const [qty, setQty] = useState("");
	const [note, setNote] = useState("");
	useOnOpen(visible, () => { setQty(""); setNote(""); });
	const { errors, check } = useFormErrors(() => {
		const n = Number(qty);
		if (qty === "" || !Number.isInteger(n) || n === 0) return { qty: "Enter the quantity as a whole number, not 0" };
		if (product.stock + n < 0) return { qty: `Only ${product.stock} in stock, it cannot go below 0` };
		return {};
	}, visible);
	const save = () => {
		const n = Number(qty);
		if (!check()) return;
		void productStockOnServer(product.id, n, note.trim()).then((r) => { if (r !== undefined) onClose(); });
	};
	return (
		<Sheet footer={<Button label="Update stock" block onPress={save} />} visible={visible} title={"Update stock: " + product.name} onClose={onClose}>
			<TextField label="Existing stock" value={String(product.stock)} onChange={() => undefined} disabled />
			<TextField label="Quantity to add" req keyboard="numbers-and-punctuation" placeholder="Enter quantity (use - to take away)" value={qty} onChange={(v) => { setQty(v.replace(/[^\d-]/g, "")); }} error={errors.qty} />
			<TextField label="Note" placeholder="restock, damaged, count correction" value={note} onChange={setNote} />
			<AppText size="xs" color="muted">Use a minus sign to take stock away, for example -2.</AppText>
		</Sheet>
	);
}
