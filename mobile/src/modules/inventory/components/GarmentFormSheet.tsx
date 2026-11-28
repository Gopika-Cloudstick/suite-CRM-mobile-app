import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { PickRow, Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { lightColors } from "@/common/theme/tokens";
import { money, toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addGarments, setGarmentAccessories, updateGarment } from "../store/inventorySlice";
import type { Garment, Grade, SizeRow } from "../types/inventory.types";
import { GRADES, nextBarcodes, shadeOf } from "../utils/inventoryStats";
import { AccessorySheet, CategorySheet } from "./InventorySheets";
import { PhotoField } from "./GarmentVisuals";

const MAX_PIECES = 100;

let rowKey = 1;
const newRow = (size = "", qty = "1"): SizeRow => ({ key: rowKey++, size, qty });

// What is wrong with the sizes and quantities, if anything (the same rules as the website).
function sizeProblem(rows: SizeRow[], required: boolean): string {
	if (required && rows.length === 0) return "Add at least one size";
	const seen = new Set<string>();
	for (const r of rows) {
		const size = r.size.trim();
		const qty = Number(r.qty);
		if (!size) return "Every size row needs a size";
		if (seen.has(size.toLowerCase())) return `Size ${size} is listed more than once, combine it into one row`;
		seen.add(size.toLowerCase());
		if (!Number.isInteger(qty) || qty < 1) return `Quantity for size ${size} must be a whole number of at least 1`;
		if (r.current !== undefined && qty < r.current) return `Size ${size} already has ${r.current} pieces, the quantity cannot be lowered here`;
	}
	return piecesOf(rows) > MAX_PIECES ? `You can add at most ${MAX_PIECES} pieces at a time` : "";
}

// New pieces the rows ask for: what is above what is already in stock.
const piecesOf = (rows: SizeRow[]) => rows.reduce((t, r) => (Number.isInteger(Number(r.qty)) && Number(r.qty) >= 1 ? t + Math.max(Number(r.qty) - (r.current ?? 0), 0) : t), 0);

interface Props {
	visible: boolean;
	/** Changing a garment; left out, new stock is added. */
	garment?: Garment | null;
	onClose: () => void;
}

const blank = { name: "", cat: "", brand: "", color: "", size: "", grade: "A" as Grade, cost: "", rent: "", bought: "", desc: "", branch: "", active: "true", image: undefined as string | undefined };

export function GarmentFormSheet({ visible, garment, onClose }: Props) {
	const dispatch = useAppDispatch();
	const scope = useScope();
	const branch = useBranch();
	const all = useAppSelector((s) => s.inventory.garments);
	const categories = useAppSelector((s) => s.inventory.categories);
	const catalogue = useAppSelector((s) => s.inventory.accessories);
	const branches = useAppSelector((s) => s.branches.branches);
	const user = useAppSelector((s) => s.settings.user);
	const editing = !!garment;
	const [f, setF] = useState(blank);
	const [rows, setRows] = useState<SizeRow[]>([]);
	const [acc, setAcc] = useState<string[]>([]);
	const [err, setErr] = useState<Record<string, string>>({});
	const [created, setCreated] = useState<string[] | null>(null);
	const [newCat, setNewCat] = useState(false);
	const [newAcc, setNewAcc] = useState(false);

	useOnOpen(visible, () => {
		setErr({});
		setCreated(null);
		if (garment) {
			setF({ name: garment.name, cat: garment.cat, brand: garment.brand, color: garment.color, size: garment.size, grade: garment.grade, cost: String(garment.cost), rent: String(garment.rent), bought: garment.bought, desc: garment.desc, branch: garment.branch, active: garment.active ? "true" : "false", image: garment.image });
			// The pieces of this product already in stock, by size: raising a count stocks more of that size.
			const same = all.filter((g) => g.active && g.name === garment.name && g.cat === garment.cat && g.brand === garment.brand && g.color === garment.color && g.branch === garment.branch);
			const bySize = new Map<string, number>();
			same.forEach((g) => bySize.set(g.size, (bySize.get(g.size) ?? 0) + 1));
			setRows([...bySize].map(([size, n]) => ({ key: rowKey++, size, qty: String(n), current: n })));
			setAcc(catalogue.filter((a) => garment.acc.some((x) => x.name === a.name && x.price === a.price)).map((a) => a.id));
		} else {
			setF({ ...blank, branch: scope.all ? "" : branch.id });
			setRows([newRow()]);
			setAcc([]);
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
		if (editing && !f.size.trim()) e.size = "Size is required";
		if (f.cost.trim() === "" || !(Number(f.cost) >= 0)) e.cost = "Purchase cost is required";
		if (f.rent.trim() === "" || !(Number(f.rent) >= 0)) e.rent = "Rental price is required";
		if (!f.bought) e.bought = "Purchase date is required";
		else if (f.bought > TODAY) e.bought = "Purchase date cannot be in the future";
		if (!editing && !f.branch) e.branch = "Choose the branch";
		const sizes = sizeProblem(rows, !editing);
		if (sizes) e.sizes = sizes;
		if (Object.keys(e).length) return setErr(e);

		const target = branches.find((b) => b.id === (garment?.branch ?? f.branch)) ?? branch;
		const hex = shadeOf(f.color, garment?.hex ?? lightColors.accent);
		const chosen = catalogue.filter((a) => acc.includes(a.id)).map((a) => ({ id: a.id, name: a.name, price: a.price }));
		const base = { name: toTitleCase(f.name.trim()), cat: f.cat, brand: f.brand.trim(), color: f.color.trim(), grade: f.grade, cost: Number(f.cost), rent: Number(f.rent), bought: f.bought, desc: f.desc.trim(), image: f.image, hex };

		// One new garment (its own barcode) for every piece the rows ask for.
		const extra: { size: string }[] = rows.flatMap((r) => Array.from({ length: Math.max(Number(r.qty) - (r.current ?? 0), 0) }, () => ({ size: r.size.trim() })));
		const codes = nextBarcodes(all, target.prefix, extra.length, target.barcodeDigits);
		const id0 = all.reduce((m, g) => Math.max(m, Number(g.id.replace(/\D/g, "")) || 0), 0);
		const pieces: Garment[] = extra.map((x, i) => ({ ...base, id: "g" + (id0 + 1 + i), bc: codes[i], size: x.size, branch: target.id, status: "available", rents: 0, acc: chosen, active: f.active === "true" }));

		if (garment) {
			dispatch(updateGarment({ id: garment.id, patch: { ...base, size: f.size.trim(), active: garment.status === "retired" ? garment.active : f.active === "true" }, by: user }));
			dispatch(setGarmentAccessories({ id: garment.id, ids: acc }));
			if (pieces.length) dispatch(addGarments({ list: pieces, by: user }));
			onClose();
			toast(pieces.length ? `Garment updated, ${pieces.length} more piece(s) added to stock` : "Garment updated");
			return;
		}
		dispatch(addGarments({ list: pieces, by: user }));
		toast(`${pieces.length} garment(s) added to stock`);
		setCreated(pieces.map((p) => p.bc));
	};

	if (created) {
		return (
			<Sheet visible={visible} title="Stock added" onClose={onClose} footer={<Button label="Done" block onPress={onClose} />}>
				<AppText>{created.length === 1 ? "This barcode was created:" : `These ${created.length} barcodes were created:`}</AppText>
				<View style={{ gap: 4 }}>{created.map((c) => <AppText key={c} weight="bold" mono>{c}</AppText>)}</View>
			</Sheet>
		);
	}

	const incoming = piecesOf(rows);
	return (
		<>
			<Sheet footer={<Button label={editing ? "Save changes" : "Add to stock"} block onPress={save} />} visible={visible} title={editing && garment ? "Edit " + garment.bc : "Add stock"} onClose={onClose}>
				<PhotoField label="Product photo" value={f.image} onChange={set("image")} />
				<TextField label="Name" req value={f.name} onChange={set("name")} error={err.name} />
				<SelectField label="Category" req value={f.cat} onChange={set("cat")} options={categories.filter((c) => c.active || c.name === f.cat).map((c) => [c.name, c.name])} placeholder="Choose a category" error={err.cat} />
				<Button label="New category" icon="plus" variant="ghost" size="sm" onPress={() => setNewCat(true)} />
				<Row><Flex><TextField label="Brand" req value={f.brand} onChange={set("brand")} error={err.brand} /></Flex><Flex><TextField label="Colour" req value={f.color} onChange={set("color")} error={err.color} /></Flex></Row>
				{editing ? <TextField label="Size" req value={f.size} onChange={set("size")} error={err.size} hint="Changes only this piece." /> : null}
				<SelectField label="Condition" value={f.grade} onChange={(v) => set("grade")(v as Grade)} options={GRADES} />
				<Row><Flex><TextField label="Purchase cost" req keyboard="decimal-pad" value={f.cost} onChange={set("cost")} error={err.cost} /></Flex><Flex><TextField label="Rental price" req keyboard="decimal-pad" value={f.rent} onChange={set("rent")} error={err.rent} /></Flex></Row>
				<DateField label="Purchase date" req max={TODAY} value={f.bought} onChange={set("bought")} hint={err.bought} />
				{!editing && scope.all ? <SelectField label="Branch" req value={f.branch} onChange={set("branch")} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" error={err.branch} /> : null}
				<SelectField label="Status" value={f.active} onChange={set("active")} options={[["true", "Active"], ["false", "Inactive"]]} disabled={garment?.status === "retired"} />

				<View style={{ gap: 8 }}>
					<AppText size="sm" weight="semibold" color="muted">{editing ? "Sizes in stock" : "Sizes and quantities"}{editing ? "" : <AppText size="sm" color="danger"> *</AppText>}</AppText>
					{rows.map((r) => (
						<Row key={r.key}>
							<Flex><TextField label="Size" placeholder="e.g. 40 or M" value={r.size} onChange={(v) => patchRow(r.key, { size: v })} disabled={r.current !== undefined} /></Flex>
							<Flex><TextField label={r.current !== undefined ? `Qty (now ${r.current})` : "Qty"} keyboard="number-pad" value={r.qty} onChange={(v) => patchRow(r.key, { qty: v.replace(/\D/g, "") })} /></Flex>
							{r.current === undefined ? <View style={{ justifyContent: "flex-end" }}><Button icon="x" variant="ghost" square accessibilityLabel="Remove size" onPress={() => { setRows((x) => x.filter((y) => y.key !== r.key)); setErr((x) => ({ ...x, sizes: "" })); }} /></View> : null}
						</Row>
					))}
					<Button label={editing ? "Add another size" : "Add size"} icon="plus" variant="ghost" size="sm" onPress={() => setRows((r) => [...r, newRow()])} />
					{err.sizes ? <AppText size="xs" color="danger" accessibilityRole="alert">{err.sizes}</AppText> : <AppText size="xs" color="muted">{editing ? "Raise a quantity or add a size to stock new pieces with the same details, each with its own barcode." : "Each piece gets its own barcode."}{incoming > 0 ? ` ${incoming} new piece${incoming === 1 ? "" : "s"}, ${incoming} barcode${incoming === 1 ? "" : "s"}.` : ""}</AppText>}
				</View>

				<TextField label="Description" multiline value={f.desc} onChange={set("desc")} />

				<View style={{ gap: 8 }}>
					<AppText size="sm" weight="semibold" color="muted">Accessories ({acc.length} of {catalogue.filter((a) => a.active || acc.includes(a.id)).length} selected)</AppText>
					{catalogue.filter((a) => a.active || acc.includes(a.id)).map((a) => (
						<PickRow key={a.id} title={a.name} right={<AppText size="sm" weight="bold">{money(a.price)}</AppText>} on={acc.includes(a.id)} onPress={() => setAcc((x) => (x.includes(a.id) ? x.filter((y) => y !== a.id) : [...x, a.id]))} />
					))}
					{catalogue.length === 0 ? <AppText size="sm" color="muted">No accessories set up yet</AppText> : null}
					<Button label="Add accessory" icon="plus" variant="ghost" size="sm" onPress={() => setNewAcc(true)} />
				</View>
			</Sheet>
			<CategorySheet visible={newCat} onClose={() => setNewCat(false)} onAdded={(name) => set("cat")(name)} />
			<AccessorySheet visible={newAcc} accessory={null} onClose={() => setNewAcc(false)} onSaved={(a) => setAcc((x) => [...x, a.id])} />
		</>
	);
}
