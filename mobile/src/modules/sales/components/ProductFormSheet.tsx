import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Flex, Row } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { PhotoField } from "@/modules/inventory/components/GarmentVisuals";
import { adjustStock, addProducts, updateProduct } from "../store/saleSlice";
import type { Product, SizeRow } from "../types/sale.types";
import { SaleCategorySheet } from "./SaleSheets";

let rowKey = 1;
const newRow = (size = "", qty = "1", own = false): SizeRow => ({ key: rowKey++, size, qty, own });

// What is wrong with the sizes and stock, if anything (the same rules as the website).
function sizeProblem(rows: SizeRow[]): string {
	const seen = new Set<string>();
	for (const r of rows) {
		const size = r.size.trim();
		const qty = Number(r.qty);
		if (!size) return "Every size row needs a size";
		if (seen.has(size.toLowerCase())) return `Size ${size} is listed more than once, combine it into one row`;
		seen.add(size.toLowerCase());
		if (r.own) {
			if (r.qty === "" || !Number.isInteger(qty) || qty < 0) return "Stock must be a whole number, 0 or more";
		} else if (!Number.isInteger(qty) || qty < 1) return `Quantity for size ${size} must be a whole number of at least 1`;
	}
	return "";
}

interface Props {
	visible: boolean;
	/** Changing a product; left out, a new product is added. */
	product?: Product | null;
	onClose: () => void;
}

const blank = { name: "", cat: "", brand: "", color: "", cost: "", price: "", branch: "", active: "true", image: undefined as string | undefined };

export function ProductFormSheet({ visible, product, onClose }: Props) {
	const dispatch = useAppDispatch();
	const scope = useScope();
	const branch = useBranch();
	const products = useAppSelector((s) => s.sales.products);
	const categories = useAppSelector((s) => s.sales.categories);
	const branches = useAppSelector((s) => s.branches.branches);
	const user = useAppSelector((s) => s.settings.user);
	const editing = !!product;
	const [f, setF] = useState(blank);
	const [rows, setRows] = useState<SizeRow[]>([]);
	const [err, setErr] = useState<Record<string, string>>({});
	const [newCat, setNewCat] = useState(false);

	useOnOpen(visible, () => {
		setErr({});
		if (product) {
			setF({ name: product.name, cat: product.cat, brand: product.brand, color: product.color, cost: String(product.cost), price: String(product.price), branch: product.branch, active: product.active ? "true" : "false", image: product.image });
			setRows([newRow(product.size, String(product.stock), true)]);
		} else {
			setF({ ...blank, branch: scope.all ? "" : branch.id });
			setRows([newRow()]);
		}
	});

	const set = <K extends keyof typeof blank>(k: K) => (v: (typeof blank)[K]) => { setF((x) => ({ ...x, [k]: v })); setErr((e) => ({ ...e, [k]: "" })); };
	const patchRow = (key: number, p: Partial<SizeRow>) => { setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x))); setErr((e) => ({ ...e, sizes: "" })); };

	const save = () => {
		const e: Record<string, string> = {};
		if (!f.name.trim()) e.name = "Name is required";
		if (!f.cat) e.cat = "Select a category";
		if (!f.brand.trim()) e.brand = "Brand is required";
		if (!f.color.trim()) e.color = "Colour is required";
		if (f.cost.trim() === "" || !(Number(f.cost) >= 0)) e.cost = "Cost price is required";
		if (f.price.trim() === "" || !(Number(f.price) >= 0)) e.price = "Sale price is required";
		if (!editing && !f.branch) e.branch = "Choose the branch";
		const sizes = sizeProblem(rows);
		if (sizes) e.sizes = sizes;
		if (!editing && rows.length === 0) e.sizes = "Add at least one size";
		if (Object.keys(e).length) return setErr(e);

		const base = { name: f.name.trim(), cat: f.cat, brand: f.brand.trim(), color: f.color.trim(), cost: Number(f.cost), price: Number(f.price), active: f.active === "true", image: f.image };
		const target = editing ? product!.branch : f.branch;
		const top = products.reduce((m, p) => Math.max(m, Number(p.sku.replace(/\D/g, "")) || 0), 0);
		const id0 = products.reduce((m, p) => Math.max(m, Number(p.id.replace(/\D/g, "")) || 0), 0);

		// The product being changed keeps its own row; every other row becomes a new product (its own SKU) of that size.
		const fresh = rows.filter((r) => !r.own);
		const list: Product[] = fresh.map((r, i) => ({ ...base, id: "p" + (id0 + 1 + i), sku: "PRD-" + String(top + 1 + i).padStart(3, "0"), size: r.size.trim(), stock: Number(r.qty), branch: target, created: TODAY }));

		if (product) {
			const own = rows.find((r) => r.own)!;
			dispatch(updateProduct({ id: product.id, patch: { ...base, size: own.size.trim() }, by: user }));
			const delta = Number(own.qty) - product.stock;
			if (delta !== 0) dispatch(adjustStock({ id: product.id, delta, note: "Stock edited from the product form", by: user }));
			if (list.length) dispatch(addProducts({ list, by: user }));
			onClose();
			toast(list.length ? `Product updated and ${list.length} ${list.length === 1 ? "size" : "sizes"} added` : "Product updated");
			return;
		}
		dispatch(addProducts({ list, by: user }));
		onClose();
		toast(list.length === 1 ? "Product added to stock" : `${list.length} products added to stock`);
	};

	const added = rows.filter((r) => !r.own).length;
	return (
		<>
			<Sheet footer={<Button label={editing ? "Save changes" : "Add to stock"} block onPress={save} />} visible={visible} title={editing && product ? "Edit " + product.sku : "Add product"} onClose={onClose}>
				<PhotoField label="Product photo" value={f.image} onChange={set("image")} />
				<TextField label="Name" req value={f.name} onChange={set("name")} error={err.name} />
				<SelectField label="Category" req value={f.cat} onChange={set("cat")} options={categories.filter((c) => c.active || c.name === f.cat).map((c) => [c.name, c.name])} placeholder="Choose a category" error={err.cat} />
				<Button label="New category" icon="plus" variant="ghost" size="sm" onPress={() => setNewCat(true)} />
				<Row><Flex><TextField label="Brand" req value={f.brand} onChange={set("brand")} error={err.brand} /></Flex><Flex><TextField label="Colour" req value={f.color} onChange={set("color")} error={err.color} /></Flex></Row>
				<Row><Flex><TextField label="Cost price" req keyboard="decimal-pad" value={f.cost} onChange={set("cost")} error={err.cost} /></Flex><Flex><TextField label="Sale price" req keyboard="decimal-pad" value={f.price} onChange={set("price")} error={err.price} /></Flex></Row>
				<SelectField label="Status" value={f.active} onChange={set("active")} options={[["true", "Active"], ["false", "Inactive"]]} />
				{!editing && scope.all ? <SelectField label="Branch" req value={f.branch} onChange={set("branch")} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" error={err.branch} /> : null}
				{editing && product ? <TextField label="Branch" value={branches.find((b) => b.id === product.branch)?.name ?? ""} onChange={() => undefined} disabled hint="Move stock to another branch with a transfer" /> : null}

				<View style={{ gap: 8 }}>
					<AppText size="sm" weight="semibold" color="muted">Sizes and quantities<AppText size="sm" color="danger"> *</AppText></AppText>
					{rows.map((r) => (
						<Row key={r.key}>
							<Flex><TextField label="Size" placeholder="e.g. 40 or M" value={r.size} onChange={(v) => patchRow(r.key, { size: v })} /></Flex>
							<Flex><TextField label={r.own ? "Stock" : "Qty"} keyboard="number-pad" value={r.qty} onChange={(v) => patchRow(r.key, { qty: v.replace(/\D/g, "") })} /></Flex>
							{!r.own ? <View style={{ justifyContent: "flex-end" }}><Button icon="x" variant="ghost" square accessibilityLabel="Remove size" onPress={() => { setRows((x) => x.filter((y) => y.key !== r.key)); setErr((x) => ({ ...x, sizes: "" })); }} /></View> : null}
						</Row>
					))}
					<Button label={editing ? "Add another size" : "Add size"} icon="plus" variant="ghost" size="sm" onPress={() => setRows((r) => [...r, newRow()])} />
					{err.sizes ? <AppText size="xs" color="danger" accessibilityRole="alert">{err.sizes}</AppText> : <AppText size="xs" color="muted">{editing ? `Change this product's size or stock, or add more sizes. Each added size becomes its own product with its own SKU${added ? `: ${added} new product(s) will be added` : ""}.` : "Each size is added as its own product with its own SKU."}</AppText>}
				</View>
			</Sheet>
			<SaleCategorySheet visible={newCat} onClose={() => setNewCat(false)} onAdded={(name) => set("cat")(name)} />
		</>
	);
}
