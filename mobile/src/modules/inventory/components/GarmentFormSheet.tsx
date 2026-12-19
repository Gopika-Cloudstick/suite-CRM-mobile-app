import { useMemo, useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { PickRow, Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useCategoryAccess, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { money, toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { garmentCreateOnServer, garmentUpdateOnServer, type GarmentPayload } from "@/common/api/writes";
import type { Garment, Grade, SizeRow } from "../types/inventory.types";
import { accessoriesOfBranch, canChangeGarmentAccessories, homeBranchOf } from "../utils/accessories";
import { GRADES } from "../utils/inventoryStats";
import { AccessorySheet, CategorySheet } from "./InventorySheets";
import { BarcodeView, PhotoField } from "./GarmentVisuals";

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
		if (r.current !== undefined && qty < r.current) return `Size ${size} already has ${r.current} ${r.current === 1 ? "piece" : "pieces"}, so the quantity can't be reduced here. To remove pieces, open Inventory > Garments, tap the piece and use Retire or Delete on its own page.`;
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
	const scope = useScope();
	const branch = useBranch();
	const all = useAppSelector((s) => s.inventory.garments);
	const categories = useAppSelector((s) => s.inventory.categories);
	const seeCategories = useCategoryAccess();
	const allAccessories = useAppSelector((s) => s.inventory.accessories);
	const branches = useAppSelector((s) => s.branches.branches);
	const editing = !!garment;
	const [f, setF] = useState(blank);
	const [rows, setRows] = useState<SizeRow[]>([]);
	const [acc, setAcc] = useState<string[]>([]);
	const [err, setErr] = useState<Record<string, string>>({});
	const [created, setCreated] = useState<string[] | null>(null);
	const [newCat, setNewCat] = useState(false);
	const [newAcc, setNewAcc] = useState(false);
	const [adding, setAdding] = useState(false); // the "Add existing accessory" picker
	const [chosen, setChosen] = useState<string[]>([]); // ticked in the picker, not on the product until confirmed
	// A garment's accessories are its branch's: its own when editing, else the branch being stocked into (chosen here by a super admin).
	const gBranch = garment ? homeBranchOf(garment) : scope.all ? f.branch : branch.id;
	const catalogue = useMemo(() => accessoriesOfBranch(allAccessories, gBranch), [allAccessories, gBranch]);
	// A branch user cannot change the accessories of a garment on loan from another branch.
	const canChangeAcc = !garment || canChangeGarmentAccessories(scope, garment);
	// What is on the garment now, by id: shown from the garment itself when the list does not carry it.
	const selected = acc.map((id) => catalogue.find((a) => a.id === id) ?? garment?.acc.find((x) => x.id === id)).filter((a): a is { id: string; name: string; price: number } => !!a);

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
			// By id, straight from the garment: matching by name and price would also pick the same-named accessory of another branch.
			setAcc(garment.acc.map((x) => x.id));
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

		// What the server needs: the sizes with their full quantities (new pieces are the quantity above what is in stock).
		const payload: GarmentPayload = {
			name: toTitleCase(f.name.trim()),
			cat: f.cat,
			brand: f.brand.trim(),
			color: f.color.trim(),
			grade: f.grade,
			cost: Number(f.cost),
			rent: Number(f.rent),
			bought: f.bought,
			desc: f.desc.trim(),
			active: garment?.status === "retired" ? garment.active : f.active === "true",
			acc,
			sizes: rows.map((r) => ({ size: r.size.trim(), quantity: Number(r.qty) })),
			image: f.image
		};
		if (garment) {
			void garmentUpdateOnServer(garment.id, f.size.trim(), payload).then((added) => {
				if (added === undefined) return;
				toast(added > 0 ? `Garment updated, ${added} more piece(s) added to stock` : "Garment updated");
			});
			onClose();
			return;
		}
		void garmentCreateOnServer(payload, scope.all ? f.branch : branch.id).then((codes) => {
			if (!codes) return;
			toast(`${codes.length} garment(s) added to stock`);
			setCreated(codes);
		});
	};

	if (created) {
		return (
			<Sheet visible={visible} title="Stock added" onClose={onClose} footer={<Button label="Done" block onPress={onClose} />}>
				<AppText>{created.length === 1 ? "This barcode was created:" : `These ${created.length} barcodes were created:`}</AppText>
				<View style={{ gap: 16 }}>{created.map((c) => <BarcodeView key={c} value={c} />)}</View>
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
				{seeCategories ? <Button label="New category" icon="plus" variant="ghost" size="sm" onPress={() => setNewCat(true)} /> : null}
				<Row top><Flex><TextField label="Brand" req value={f.brand} onChange={set("brand")} error={err.brand} /></Flex><Flex><TextField label="Colour" req value={f.color} onChange={set("color")} error={err.color} /></Flex></Row>
				{editing ? <TextField label="Size" req value={f.size} onChange={set("size")} error={err.size} hint="Changes only this piece." /> : null}
				<SelectField label="Condition" value={f.grade} onChange={(v) => set("grade")(v as Grade)} options={GRADES} />
				<Row top><Flex><TextField label="Purchase cost" req keyboard="decimal-pad" value={f.cost} onChange={set("cost")} error={err.cost} /></Flex><Flex><TextField label="Rental price" req keyboard="decimal-pad" value={f.rent} onChange={set("rent")} error={err.rent} /></Flex></Row>
				<DateField label="Purchase date" req max={TODAY} value={f.bought} onChange={set("bought")} hint={err.bought} />
				{!editing && scope.all ? <SelectField label="Branch" req value={f.branch} onChange={(v) => { set("branch")(v); setAcc([]); }} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" error={err.branch} /> : null}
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
					{selected.map((a) => (
						<Row key={a.id}>
							<Flex><PickRow title={a.name} right={<AppText size="sm" weight="bold">{money(a.price)}</AppText>} on onPress={() => undefined} /></Flex>
							{canChangeAcc ? <Button label="Remove" variant="ghost" size="sm" accessibilityLabel={"Remove " + a.name} onPress={() => setAcc((x) => x.filter((y) => y !== a.id))} /> : null}
						</Row>
					))}
					{acc.length === 0 ? <AppText size="sm" color="muted">{catalogue.length === 0 ? "No accessories set up yet" : "No accessories added to this product"}</AppText> : null}
					{!gBranch ? <AppText size="sm" color="muted">Choose the branch to pick its accessories.</AppText> : null}
					{canChangeAcc && gBranch && catalogue.some((a) => a.active && !acc.includes(a.id)) ? <Button label="Add existing accessory" icon="plus" variant="ghost" size="sm" onPress={() => { setChosen([]); setAdding(true); }} /> : null}
					{canChangeAcc && gBranch ? <Button label="Add new accessory" icon="plus" variant="ghost" size="sm" onPress={() => setNewAcc(true)} /> : null}
				</View>
			</Sheet>
			<Sheet
				visible={adding}
				title="Add existing accessory"
				onClose={() => setAdding(false)}
				footer={<Button label={chosen.length ? "Add " + chosen.length + " selected" : "Add selected"} block disabled={chosen.length === 0} onPress={() => { setAcc((x) => [...x, ...chosen.filter((id) => !x.includes(id))]); setAdding(false); }} />}
			>
				{catalogue.filter((a) => a.active && !acc.includes(a.id)).map((a) => (
					<PickRow key={a.id} title={a.name} right={<AppText size="sm" weight="bold">{money(a.price)}</AppText>} on={chosen.includes(a.id)} onPress={() => setChosen((x) => (x.includes(a.id) ? x.filter((y) => y !== a.id) : [...x, a.id]))} />
				))}
			</Sheet>
			<CategorySheet visible={newCat} onClose={() => setNewCat(false)} onAdded={(name) => set("cat")(name)} />
			<AccessorySheet visible={newAcc} accessory={null} branch={gBranch} onClose={() => setNewAcc(false)} onSaved={(a) => setAcc((x) => [...x, a.id])} onResolved={(tempId, real) => setAcc((x) => (real ? x.map((y) => (y === tempId ? real.id : y)) : x.filter((y) => y !== tempId)))} />
		</>
	);
}
