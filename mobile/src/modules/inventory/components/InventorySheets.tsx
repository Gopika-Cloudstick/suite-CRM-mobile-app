import { useState } from "react";
import { STATUS } from "@/common/utils/status";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toTitleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { createTransfers } from "@/modules/transfers/store/transferThunks";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addAccessory, addCategory, markDamaged, setFilters, startRepair, updateAccessory, updateCategory } from "../store/inventorySlice";
import type { AccessoryItem, Category, Garment, GarmentFilters } from "../types/inventory.types";
import { GSTAT, MOVEMENT_TYPES, movementLabel } from "../utils/inventoryStats";
import { PhotoField } from "./GarmentVisuals";

interface SheetProps {
	visible: boolean;
	onClose: () => void;
}

export function GarmentFiltersSheet({ visible, onClose, status = "all", onStatus }: SheetProps & { status?: string; onStatus?: (s: string) => void }) {
	const dispatch = useAppDispatch();
	const scope = useScope();
	const categories = useAppSelector((s) => s.inventory.categories);
	const branches = useAppSelector((s) => s.branches.branches);
	const value = useAppSelector((s) => s.inventory.filters);
	const [f, setF] = useState<GarmentFilters>(value);
	const [st, setSt] = useState(status);
	useOnOpen(visible, () => { setF(value); setSt(status); });
	return (
		<Sheet
			visible={visible}
			title="Filter garments"
			onClose={onClose}
			footer={
				<Row>
					<Flex><Button label="Clear" variant="ghost" block onPress={() => { dispatch(setFilters({ size: "", color: "", cat: "", branch: "" })); onStatus?.("all"); onClose(); }} /></Flex>
					<Flex><Button label="Apply" block onPress={() => { dispatch(setFilters(f)); onStatus?.(st); onClose(); }} /></Flex>
				</Row>
			}
		>
			{onStatus ? <SelectField label="Status" value={st === "all" ? "" : st} onChange={(v) => setSt(v || "all")} options={GSTAT.map((k) => [k, STATUS[k][0]] as [string, string])} placeholder="All statuses" /> : null}
			{scope.all ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF({ ...f, branch: v })} options={branches.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
			<SelectField label="Category" value={f.cat} onChange={(v) => setF({ ...f, cat: v })} options={categories.map((c) => [c.name, c.name])} placeholder="All categories" />
			<TextField label="Size" value={f.size} onChange={(v) => setF({ ...f, size: v })} />
			<TextField label="Colour" value={f.color} onChange={(v) => setF({ ...f, color: v })} />
		</Sheet>
	);
}

export interface MovementFilters {
	type: string;
	branch: string;
	from: string;
	to: string;
}

export const blankMovementFilters: MovementFilters = { type: "", branch: "", from: "", to: "" };

export function MovementFiltersSheet({ visible, onClose, value, onApply }: SheetProps & { value: MovementFilters; onApply: (f: MovementFilters) => void }) {
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [f, setF] = useState(value);
	useOnOpen(visible, () => { setF(value); });
	return (
		<Sheet
			visible={visible}
			title="Filter movements"
			onClose={onClose}
			footer={
				<Row>
					<Flex><Button label="Clear" variant="ghost" block onPress={() => { onApply(blankMovementFilters); onClose(); }} /></Flex>
					<Flex><Button label="Apply" block onPress={() => { onApply(f); onClose(); }} /></Flex>
				</Row>
			}
		>
			<SelectField label="Type" value={f.type} onChange={(v) => setF({ ...f, type: v })} options={MOVEMENT_TYPES.map((t) => [t, movementLabel(t)])} placeholder="All types" />
			{scope.all ? <SelectField label="Branch" value={f.branch} onChange={(v) => setF({ ...f, branch: v })} options={branches.map((b) => [b.id, b.name])} placeholder="All branches" /> : null}
			<DateField label="From" max={f.to || undefined} value={f.from} onChange={(v) => setF({ ...f, from: v })} />
			<DateField label="To" min={f.from || undefined} value={f.to} onChange={(v) => setF({ ...f, to: v })} />
		</Sheet>
	);
}

/** Adds a category, or (with `category`) changes one: its name and photo. */
export function CategorySheet({ visible, onClose, onAdded, category }: SheetProps & { onAdded?: (name: string) => void; category?: Category | null }) {
	const dispatch = useAppDispatch();
	const categories = useAppSelector((s) => s.inventory.categories);
	const [name, setName] = useState("");
	const [image, setImage] = useState<string | undefined>();
	useOnOpen(visible, () => { setName(category?.name ?? ""); setImage(category?.image); });
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!n) return toast("Enter a name");
		if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category?.name)) return toast("This category already exists, pick it from the list");
		if (category) {
			dispatch(updateCategory({ name: category.name, to: n, image: image ?? "" }));
			toast("Category updated");
		} else {
			dispatch(addCategory({ name: n, image }));
			onAdded?.(n);
			toast("Category added");
		}
		onClose();
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={category ? "Edit category" : "New category"} onClose={onClose}>
			<PhotoField label="Category photo" value={image} onChange={setImage} />
			<TextField label="Name" req autoCapitalize="words" value={name} onChange={(v) => setName(toTitleCase(v))} onSubmit={save} />
		</Sheet>
	);
}

/** Adds an accessory to the shop's catalogue, or (with `accessory`) changes one: its name and rental price. */
export function AccessorySheet({ visible, onClose, accessory, onSaved }: SheetProps & { accessory: AccessoryItem | null; onSaved?: (a: AccessoryItem) => void }) {
	const dispatch = useAppDispatch();
	const list = useAppSelector((s) => s.inventory.accessories);
	const [name, setName] = useState("");
	const [price, setPrice] = useState("");
	useOnOpen(visible, () => { setName(accessory?.name ?? ""); setPrice(accessory ? String(accessory.price) : ""); });
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!n) return toast("Enter a name");
		if (price.trim() === "" || !(Number(price) >= 0)) return toast("Enter the rental price");
		if (list.some((a) => a.name.toLowerCase() === n.toLowerCase() && a.id !== accessory?.id)) return toast("This accessory already exists");
		if (accessory) {
			dispatch(updateAccessory({ id: accessory.id, name: n, price: Number(price) }));
			onSaved?.({ ...accessory, name: n, price: Number(price) });
			toast("Accessory updated");
		} else {
			const id = "ac" + (list.reduce((m, a) => Math.max(m, Number(a.id.replace(/\D/g, "")) || 0), 0) + 1);
			dispatch(addAccessory({ id, name: n, price: Number(price) }));
			onSaved?.({ id, name: n, price: Number(price), active: true });
			toast("Accessory added");
		}
		onClose();
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={accessory ? "Edit accessory" : "Add accessory"} onClose={onClose}>
			<TextField label="Name" req autoCapitalize="words" value={name} onChange={setName} />
			<TextField label="Rental price" req keyboard="decimal-pad" value={price} onChange={setPrice} onSubmit={save} />
		</Sheet>
	);
}

/** Marks a garment damaged and starts its damage record. */
export function DamageSheet({ visible, onClose, garment }: SheetProps & { garment: Garment }) {
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const [description, setDescription] = useState("");
	const [missing, setMissing] = useState("");
	useOnOpen(visible, () => { setDescription(""); setMissing(""); });
	const save = () => {
		if (!description.trim()) return toast("Describe the damage");
		dispatch(markDamaged({ id: garment.id, description: description.trim(), missing: missing.trim(), by: user }));
		onClose();
		toast("Marked damaged");
	};
	return (
		<Sheet footer={<Button label="Mark damaged" variant="danger" block onPress={save} />} visible={visible} title="Mark damaged" onClose={onClose}>
			<TextField label="What is damaged" req multiline value={description} onChange={setDescription} />
			<TextField label="Missing items" value={missing} onChange={setMissing} />
		</Sheet>
	);
}

/** Starts the repair of a damaged garment, with what it will cost. */
export function RepairSheet({ visible, onClose, garment, cost }: SheetProps & { garment: Garment; cost?: number }) {
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const [amount, setAmount] = useState("");
	const [note, setNote] = useState("");
	useOnOpen(visible, () => { setAmount(cost ? String(cost) : ""); setNote(""); });
	const save = () => {
		if (amount.trim() === "" || !(Number(amount) >= 0)) return toast("Enter the repair cost");
		dispatch(startRepair({ id: garment.id, cost: Number(amount), note: note.trim(), by: user }));
		onClose();
		toast("Repair started");
	};
	return (
		<Sheet footer={<Button label="Start repair" block onPress={save} />} visible={visible} title="Repair" onClose={onClose}>
			<TextField label="Repair cost" req keyboard="decimal-pad" value={amount} onChange={setAmount} />
			<TextField label="Note" multiline value={note} onChange={setNote} />
		</Sheet>
	);
}

/** Moves one garment to another branch, for good or for a while (the same transfer the Transfers screen makes). */
export function GarmentTransferSheet({ visible, onClose, garment }: SheetProps & { garment: Garment }) {
	const dispatch = useAppDispatch();
	const branches = useAppSelector((s) => s.branches.branches);
	const blank = { to: "", type: "temporary", date: TODAY, expected: "", note: "" };
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => { setF(blank); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));
	const from = branches.find((b) => b.id === garment.branch);
	const save = () => {
		const problem = dispatch(createTransfers({ kind: "garment", fromId: garment.branch, toId: f.to, items: [{ id: garment.id }], type: f.type as "temporary" | "permanent", date: f.date, expected: f.expected, note: f.note }));
		if (problem) return toast(problem);
		onClose();
		toast("Transfer recorded");
	};
	return (
		<Sheet footer={<Button label="Transfer" block onPress={save} />} visible={visible} title="New stock transfer" onClose={onClose}>
			<TextField label="Source branch" value={from?.name ?? ""} onChange={() => undefined} disabled />
			<SelectField label="Destination branch" req value={f.to} onChange={p("to")} options={branches.filter((b) => b.id !== garment.branch).map((b) => [b.id, b.name])} placeholder="Choose branch" />
			<SelectField label="Type" value={f.type} onChange={p("type")} options={[["temporary", "Temporary (will come back)"], ["permanent", "Permanent (changes home branch)"]]} />
			<DateField label="Transfer date" value={f.date} onChange={p("date")} hint={f.date > TODAY ? "Future date: the garment stays put and moves on this day." : undefined} />
			{f.type === "temporary" ? <DateField label="Expected return date" req min={f.date} value={f.expected} onChange={p("expected")} /> : null}
			<TextField label="Note" multiline maxLength={250} value={f.note} onChange={p("note")} />
		</Sheet>
	);
}
