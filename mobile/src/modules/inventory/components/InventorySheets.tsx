import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { lightColors } from "@/common/theme/tokens";
import { useBranch } from "@/common/hooks/useLookups";
import { toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addCategory, addGarments, setFilters } from "../store/inventorySlice";
import type { Garment, GarmentFilters } from "../types/inventory.types";

interface SheetProps {
	visible: boolean;
	onClose: () => void;
}

export function GarmentFiltersSheet({ visible, onClose }: SheetProps) {
	const dispatch = useAppDispatch();
	const categories = useAppSelector((s) => s.inventory.categories);
	const value = useAppSelector((s) => s.inventory.filters);
	const [f, setF] = useState<GarmentFilters>(value);
	useOnOpen(visible, () => { setF(value); });
	return (
		<Sheet visible={visible} title="Filter garments" onClose={onClose}>
			<SelectField label="Category" value={f.cat} onChange={(v) => setF({ ...f, cat: v })} options={categories.map((c) => [c, c])} placeholder="All categories" />
			<TextField label="Size" value={f.size} onChange={(v) => setF({ ...f, size: v })} />
			<TextField label="Colour" value={f.color} onChange={(v) => setF({ ...f, color: v })} />
			<Row>
				<Flex><Button label="Clear" variant="ghost" block onPress={() => { dispatch(setFilters({ size: "", color: "", cat: "" })); onClose(); }} /></Flex>
				<Flex><Button label="Apply" block onPress={() => { dispatch(setFilters(f)); onClose(); }} /></Flex>
			</Row>
		</Sheet>
	);
}

export function CategorySheet({ visible, onClose, onAdded }: SheetProps & { onAdded?: (name: string) => void }) {
	const dispatch = useAppDispatch();
	const categories = useAppSelector((s) => s.inventory.categories);
	const [name, setName] = useState("");
	useOnOpen(visible, () => { setName(""); });
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!n) return toast("Enter a name");
		if (categories.some((c) => c.toLowerCase() === n.toLowerCase())) return toast("This category already exists, pick it from the list");
		dispatch(addCategory(n));
		onAdded?.(n);
		onClose();
	};
	return (
		<Sheet footer={
				<>
					<Button label="Save" block onPress={save} />
				</>
			} visible={visible} title="New category" onClose={onClose}>
			<TextField label="Category name" req autoCapitalize="words" value={name} onChange={(v) => setName(toTitleCase(v))} onSubmit={save} />
		</Sheet>
	);
}

export function StockInSheet({ visible, onClose }: SheetProps) {
	const dispatch = useAppDispatch();
	const branch = useBranch();
	const categories = useAppSelector((s) => s.inventory.categories);
	const count = useAppSelector((s) => s.inventory.garments.length);
	const [f, setF] = useState({ name: "", cat: "", size: "", color: "", brand: "", rent: "", cost: "", qty: "1" });
	useOnOpen(visible, () => { setF({ name: "", cat: "", size: "", color: "", brand: "", rent: "", cost: "", qty: "1" }); });
	const p = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

	const save = () => {
		if (!f.name.trim() || !f.cat || !(+f.rent > 0)) return toast("Name, category and rental price are required");
		const n = Math.max(1, +f.qty || 1);
		const list: Garment[] = Array.from({ length: n }, (_, i) => ({ id: "g" + (count + i + 1), bc: branch.prefix + "-" + String(60 + count + i).padStart(4, "0"), name: f.name, cat: f.cat, brand: f.brand, size: f.size, color: f.color, branch: branch.id, status: "available", rents: 0, rent: +f.rent, cost: +f.cost || 0, grade: "A", bought: TODAY, hex: lightColors.accent, acc: [] }));
		dispatch(addGarments(list));
		onClose();
		toast(`${n} garment(s) added`);
	};

	return (
		<Sheet footer={
				<>
					<Button label="Add to stock" block onPress={save} />
				</>
			} visible={visible} title="Stock in" onClose={onClose}>
			<TextField label="Garment name" req value={f.name} onChange={p("name")} />
			<SelectField label="Category" req value={f.cat} onChange={p("cat")} options={categories.map((c) => [c, c])} placeholder="Select category" />
			<Row><Flex><TextField label="Size" value={f.size} onChange={p("size")} /></Flex><Flex><TextField label="Colour" value={f.color} onChange={p("color")} /></Flex></Row>
			<TextField label="Brand" value={f.brand} onChange={p("brand")} />
			<Row><Flex><TextField label="Rental price" keyboard="decimal-pad" value={f.rent} onChange={p("rent")} /></Flex><Flex><TextField label="Purchase cost" keyboard="decimal-pad" value={f.cost} onChange={p("cost")} /></Flex></Row>
			<TextField label="Quantity" keyboard="number-pad" value={f.qty} onChange={p("qty")} />
		</Sheet>
	);
}
