import { transfersCreateOnServer , accessorySaveOnServer, accessoryAddOnServer, categorySaveOnServer, garmentDamageOnServer } from "@/common/api/writes";
import { useState } from "react";
import { STATUS } from "@/common/utils/status";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { toTitleCase } from "@/common/utils/format";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setFilters } from "../store/inventorySlice";
import type { AccessoryItem, Category, Garment, GarmentFilters } from "../types/inventory.types";
import { GSTAT, MOVEMENT_TYPES, movementLabel } from "../utils/inventoryStats";
import { PhotoField } from "./GarmentVisuals";

interface SheetProps {
	visible: boolean;
	onClose: () => void;
}

export function GarmentFiltersSheet({ visible, onClose, status = "all", onStatus }: SheetProps & { status?: string; onStatus?: (s: string) => void }) {
	const scope = useScope();
	const categories = useAppSelector((s) => s.inventory.categories);
	const branches = useAppSelector((s) => s.branches.branches);
	const dispatch = useAppDispatch();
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
	const categories = useAppSelector((s) => s.inventory.categories);
	const [name, setName] = useState("");
	const [image, setImage] = useState<string | undefined>();
	useOnOpen(visible, () => { setName(category?.name ?? ""); setImage(category?.image); });
	const { errors, check } = useFormErrors(() => {
		const n = toTitleCase(name.trim());
		const e: Record<string, string> = {};
		if (!n) e.name = "Enter a name";
		else if (categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.name !== category?.name)) e.name = "This category already exists, pick it from the list";
		return e;
	}, visible);
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!check()) return;
		// Saved on the server first; the list reloads from it.
		void categorySaveOnServer(n, image, category?.name).then((id) => { if (id && !category) onAdded?.(n); });
		onClose();
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={category ? "Edit category" : "New category"} onClose={onClose}>
			<PhotoField label="Category photo" value={image} onChange={setImage} />
			<TextField label="Name" req error={errors.name} autoCapitalize="words" value={name} onChange={(v) => setName(toTitleCase(v))} onSubmit={save} />
		</Sheet>
	);
}

/**
 * Adds an accessory to a branch's list, or (with `accessory`) changes one: its name, rental price and total quantity.
 * Every branch keeps its own accessories. A new one goes to `branch` when the screen knows it (a garment's branch), else to the branch being
 * worked in; a super admin working across all branches is asked which branch.
 */
export function AccessorySheet({ visible, onClose, accessory, branch, onSaved, onResolved }: SheetProps & { accessory: AccessoryItem | null; branch?: string; onSaved?: (a: AccessoryItem) => void; onResolved?: (tempId: string, real?: AccessoryItem) => void }) {
	const list = useAppSelector((s) => s.inventory.accessories);
	const scope = useScope();
	const branches = useAppSelector((s) => s.branches.branches);
	const [name, setName] = useState("");
	const [price, setPrice] = useState("");
	const [qty, setQty] = useState("");
	const [image, setImage] = useState<string | undefined>();
	const [chosenBranch, setChosenBranch] = useState("");
	const fixedBranch = branch || scope.branchId; // "" when a super admin works across all branches
	const target = accessory ? accessory.branch ?? "" : fixedBranch || chosenBranch;
	useOnOpen(visible, () => { setName(accessory?.name ?? ""); setPrice(accessory ? String(accessory.price) : ""); setQty(accessory?.quantity ? String(accessory.quantity) : ""); setImage(accessory?.image); setChosenBranch(""); });
	const { errors, check } = useFormErrors(() => {
		const n = toTitleCase(name.trim());
		const e: Record<string, string> = {};
		if (!accessory && !target) e.branch = "Choose the branch";
		if (!n) e.name = "Enter a name";
		// A name only has to be unique inside a branch.
		else if (list.some((a) => a.name.toLowerCase() === n.toLowerCase() && a.id !== accessory?.id && (a.branch ?? "") === target)) e.name = "This accessory already exists in this branch";
		if (price.trim() === "" || !(Number(price) >= 0)) e.price = "Enter the rental price";
		if (!/^\d+$/.test(qty.trim()) || Number(qty) < 1) e.qty = "Enter the total quantity (a whole number, at least 1)";
		return e;
	}, visible);
	const save = () => {
		const n = toTitleCase(name.trim());
		if (!check()) return;
		if (accessory) void accessorySaveOnServer(n, Number(price), Number(qty), accessory.id, image).then((a) => { if (a) onSaved?.(a); });
		// A new accessory is on screen at once (the server is told afterwards), so `onSaved` gets it straight away.
		else onSaved?.(accessoryAddOnServer(n, Number(price), Number(qty), onResolved, image, target));
		onClose();
	};
	return (
		<Sheet footer={<Button label="Save" block onPress={save} />} visible={visible} title={accessory ? "Edit accessory" : "Add accessory"} onClose={onClose}>
			<PhotoField label="Accessory photo" value={image} onChange={setImage} />
			{!accessory && !fixedBranch ? <SelectField label="Branch" req value={chosenBranch} onChange={setChosenBranch} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" error={errors.branch} /> : null}
			<TextField label="Name" req error={errors.name} autoCapitalize="words" value={name} onChange={setName} />
			<TextField label="Rental price" req error={errors.price} keyboard="decimal-pad" value={price} onChange={setPrice} />
			<TextField label="Quantity" req error={errors.qty} keyboard="number-pad" value={qty} onChange={setQty} onSubmit={save} />
		</Sheet>
	);
}

/** Marks a garment damaged and starts its damage record. */
export function DamageSheet({ visible, onClose, garment }: SheetProps & { garment: Garment }) {
	const [description, setDescription] = useState("");
	const [missing, setMissing] = useState("");
	useOnOpen(visible, () => { setDescription(""); setMissing(""); });
	const { errors, check } = useFormErrors(() => (description.trim() ? {} : { description: "Describe the damage" }), visible);
	const save = () => {
		if (!check()) return;
		void garmentDamageOnServer(garment.id, "mark_damaged", { damage: { description: description.trim(), missing: missing.trim(), repair: 0, replace: 0 } }, "Garment moved to damaged stock");
		onClose();
	};
	return (
		<Sheet footer={<Button label="Mark damaged" variant="danger" block onPress={save} />} visible={visible} title="Mark damaged" onClose={onClose}>
			<TextField label="What is damaged" req error={errors.description} multiline value={description} onChange={setDescription} />
			<TextField label="Missing items" value={missing} onChange={setMissing} />
		</Sheet>
	);
}

/** Starts the repair of a damaged garment, with what it will cost. */
export function RepairSheet({ visible, onClose, garment, cost }: SheetProps & { garment: Garment; cost?: number }) {
	const [amount, setAmount] = useState("");
	const [note, setNote] = useState("");
	useOnOpen(visible, () => { setAmount(cost ? String(cost) : ""); setNote(""); });
	const { errors, check } = useFormErrors(() => (amount.trim() === "" || !(Number(amount) >= 0) ? { amount: "Enter the repair cost" } : {}), visible);
	const save = () => {
		if (!check()) return;
		void garmentDamageOnServer(garment.id, "repair", { note: note.trim(), repairCost: Number(amount) }, "Repair started");
		onClose();
	};
	return (
		<Sheet footer={<Button label="Start repair" block onPress={save} />} visible={visible} title="Repair" onClose={onClose}>
			<TextField label="Repair cost" req error={errors.amount} keyboard="decimal-pad" value={amount} onChange={setAmount} />
			<TextField label="Note" multiline value={note} onChange={setNote} />
		</Sheet>
	);
}

/** Moves one garment to another branch, for good or for a while (the same transfer the Transfers screen makes). */
export function GarmentTransferSheet({ visible, onClose, garment }: SheetProps & { garment: Garment }) {
	const branches = useAppSelector((s) => s.branches.branches);
	const blank = { to: "", type: "temporary", date: TODAY, expected: "", note: "" };
	const [f, setF] = useState(blank);
	useOnOpen(visible, () => { setF(blank); });
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));
	const from = branches.find((b) => b.id === garment.branch);
	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (!f.to) e.to = "Choose the destination branch";
		if (f.type === "temporary" && !f.expected) e.expected = "Expected return date is required for a temporary transfer";
		return e;
	}, visible);
	const save = () => {
		if (!check()) return;
		void transfersCreateOnServer({ kind: "garment", toId: f.to, items: [{ id: garment.id }], type: f.type as "temporary" | "permanent", date: f.date, expected: f.expected, note: f.note }).then((r) => { if (r) onClose(); });
	};
	return (
		<Sheet footer={<Button label="Transfer" block onPress={save} />} visible={visible} title="New stock transfer" onClose={onClose}>
			<TextField label="Source branch" value={from?.name ?? ""} onChange={() => undefined} disabled />
			<SelectField label="Destination branch" req error={errors.to} value={f.to} onChange={p("to")} options={branches.filter((b) => b.id !== garment.branch).map((b) => [b.id, b.name])} placeholder="Choose branch" />
			<SelectField label="Type" value={f.type} onChange={p("type")} options={[["temporary", "Temporary (will come back)"], ["permanent", "Permanent (changes home branch)"]]} />
			<DateField label="Transfer date" value={f.date} onChange={p("date")} hint={f.date > TODAY ? "Future date: the garment stays put and moves on this day." : undefined} />
			{f.type === "temporary" ? <DateField label="Expected return date" req error={errors.expected} min={f.date} value={f.expected} onChange={p("expected")} /> : null}
			<TextField label="Note" multiline maxLength={250} value={f.note} onChange={p("note")} />
		</Sheet>
	);
}
