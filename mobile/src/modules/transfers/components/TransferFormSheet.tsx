import { transfersCreateOnServer } from "@/common/api/writes";
import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { PickRow, Row } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { MAX_TRANSFER_ITEMS } from "../store/transferThunks";
import { TYPE_OPTIONS } from "../utils/transferUi";

interface Props {
	visible: boolean;
	kind: "garment" | "product";
	onClose: () => void;
}

const MOVABLE = ["available", "booked", "ready_to_deliver"];

interface Item { id: string; title: string; code: string; branch: string; max: number; sub: string; fields: string[] }

const squash = (v: string) => String(v ?? "").toLowerCase().replace(/[\s\-_/]+/g, "");
// Whether the text is found in any of the fields, ignoring case, spaces and dashes; several words must each be found somewhere.
const matches = (fields: string[], text: string) => {
	const t = text.trim().toLowerCase();
	if (!t) return true;
	const flat = squash(t);
	if (fields.some((f) => squash(f).includes(flat))) return true;
	const words = t.split(/\s+/).filter(Boolean);
	return words.length > 1 && words.every((w) => fields.some((f) => String(f ?? "").toLowerCase().includes(w)));
};

// Garments or products to send to another branch, the way the website does it: pick as many as are needed (search, scan, or tick
// from the list), the same source for all of them, and one destination, type, date and note for the whole transfer.
export function TransferFormSheet({ visible, kind, onClose }: Props) {
	const scope = useScope();
	const branch = useBranch();
	const branches = useAppSelector((s) => s.branches.branches);
	const garments = useAppSelector((s) => s.inventory.garments);
	const products = useAppSelector((s) => s.sales.products);
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [type, setType] = useState("temporary");
	const [date, setDate] = useState(TODAY);
	const [expected, setExpected] = useState("");
	const [note, setNote] = useState("");
	const [q, setQ] = useState("");
	const [scan, setScan] = useState("");
	const [camera, setCamera] = useState(false);
	const [picked, setPicked] = useState<string[]>([]);
	const [listOpen, setListOpen] = useState(false);
	const [problems, setProblems] = useState<string[]>([]);
	const [qty, setQty] = useState<Record<string, string>>({});
	useOnOpen(visible, () => { setFrom(scope.all ? "" : branch.id); setTo(""); setType("temporary"); setDate(TODAY); setExpected(""); setNote(""); setQ(""); setScan(""); setPicked([]); setQty({}); setListOpen(false); setProblems([]); });

	const src = scope.all ? from : branch.id;
	const isGarment = kind === "garment";
	const busy = new Set(transfers.filter((t) => t.status === "active" || t.status === "scheduled").map((t) => t.garment ?? t.code));
	const branchName = (id: string) => branches.find((x) => x.id === id)?.name ?? "";

	// Everything that can be chosen. With a source branch it is that branch's stock; before one is chosen (all-branches view) it is
	// every branch's, and picking one sets the source. Garments: in stock or booked, not out with a customer, not already moving.
	// Products: active and in stock.
	const pool: Item[] = isGarment
		? garments.filter((g) => g.active !== false && MOVABLE.includes(g.status) && !busy.has(g.id) && !busy.has(g.bc) && (!src || g.branch === src)).map((g) => ({ id: g.id, title: g.name, code: g.bc ?? "", branch: g.branch, max: 1, sub: [g.bc, g.size, g.color, src ? "" : branchName(g.branch)].filter(Boolean).join(" · "), fields: [g.name, g.bc ?? "", g.id, g.brand, g.size, g.color, g.cat] }))
		: products.filter((p) => p.active !== false && p.stock > 0 && (!src || p.branch === src)).map((p) => ({ id: p.id, title: p.name, code: p.sku, branch: p.branch, max: p.stock, sub: [p.sku, p.stock + " in stock", src ? "" : branchName(p.branch)].filter(Boolean).join(" · "), fields: [p.name, p.sku, p.id, p.brand, p.size, p.color, p.cat] }));
	const rows = pool.filter((r) => matches(r.fields, q));
	const shown = rows.slice(0, 60);
	const suggest = scan.trim() ? pool.filter((r) => matches(r.fields, scan)).slice(0, 6) : [];

	const toggle = (id: string) => {
		if (!picked.includes(id) && picked.length >= MAX_TRANSFER_ITEMS) return toast("A transfer can hold at most " + MAX_TRANSFER_ITEMS);
		setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
		if (!isGarment) setQty((cur) => ({ ...cur, [id]: cur[id] ?? "1" }));
	};
	// Choosing from the list: the first item picked in the all-branches view fixes the source branch.
	const choose = (r: Item) => {
		if (scope.all && !from) { setFrom(r.branch); setTo((t) => (t === r.branch ? "" : t)); }
		toggle(r.id);
	};
	const selectAll = () => {
		const ids = shown.map((r) => r.id);
		const all = ids.every((id) => picked.includes(id));
		setPicked(all ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])].slice(0, MAX_TRANSFER_ITEMS));
		if (!isGarment && !all) setQty((cur) => ({ ...cur, ...Object.fromEntries(ids.map((id) => [id, cur[id] ?? "1"])) }));
	};
	// Typed or scanned code: the exact barcode / SKU / ID, or the only item the text matches.
	const addByCode = (code: string) => {
		const c = squash(code);
		if (!c) return;
		const found = pool.filter((r) => squash(r.code) === c || squash(r.id) === c);
		const hit = found[0] ?? (suggest.length === 1 ? suggest[0] : undefined);
		if (!hit) return toast(suggest.length > 1 ? "Several match: pick one from the list below" : isGarment ? "No garment with that barcode or ID can be transferred" : "No product with that SKU or ID is in stock");
		if (picked.includes(hit.id)) return toast("Already in the list");
		choose(hit);
		setScan("");
		toast(hit.title + " added");
	};

	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (!src) e.from = "Choose the source branch";
		if (!to) e.to = "Choose the destination branch";
		if (!picked.length) e.items = "Add at least one " + (isGarment ? "garment" : "product");
		if (type === "temporary" && !expected) e.expected = "Expected return date is required for a temporary transfer";
		return e;
	}, visible);
	const save = () => {
		if (!check()) return;
		setProblems([]);
		void transfersCreateOnServer({ kind, toId: to, items: picked.map((id) => ({ id, qty: isGarment ? undefined : Number(qty[id] || 0) })), type: type as "temporary" | "permanent", date, expected, note }).then((r) => {
			if (!r) return;
			if (!r.failed.length) return onClose();
			// Garments that moved leave the list; only the refused ones stay, each with the server's own reason.
			const bad = new Set(r.failed.map((f) => f.id));
			setPicked((cur) => cur.filter((id) => bad.has(id)));
			setProblems(r.failed.map((f) => f.error));
		});
	};

	return (
		<>
			<Sheet
				visible={visible}
				title={isGarment ? "New stock transfer" : "New product transfer"}
				onClose={onClose}
				footer={<Button label={picked.length > 1 ? `Transfer ${picked.length} ${isGarment ? "garments" : "products"}` : "Transfer"} block onPress={save} />}
			>
				{scope.all ? <SelectField label="Source branch" req error={errors.from} value={from} onChange={(v) => { setFrom(v); setTo((t) => (t === v ? "" : t)); setPicked([]); }} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" /> : <TextField label="Source branch" value={branch.name} onChange={() => undefined} disabled />}
				<SelectField label="Destination branch" req error={errors.to} value={to} onChange={setTo} options={branches.filter((b) => b.id !== src).map((b) => [b.id, b.name])} placeholder="Choose branch" />

				<Row>
					<View style={{ flex: 1 }}><TextField label={isGarment ? "Search or scan a barcode" : "Search or scan a Product ID / SKU"} value={scan} onChange={setScan} autoCapitalize="characters" placeholder={isGarment ? "Barcode, ID or name" : "Product ID, SKU or name"} onSubmit={() => addByCode(scan)} /></View>
					<View style={{ paddingTop: 22 }}><Button icon="scan" square accessibilityLabel="Scan with camera" onPress={() => setCamera(true)} /></View>
				</Row>
				{suggest.length ? (
					<View style={{ gap: 8 }}>
						{suggest.map((r) => <PickRow key={r.id} title={r.title} subtitle={r.sub} on={picked.includes(r.id)} onPress={() => { choose(r); setScan(""); }} />)}
					</View>
				) : scan.trim() ? <AppText size="sm" color="muted">{isGarment ? "No available garment matches that." : "No product in stock matches that."}</AppText> : null}
				<Button label={listOpen ? (isGarment ? "Hide Garment List" : "Hide Product List") : "Select Multiple Products"} variant="ghost" block onPress={() => setListOpen((v) => !v)} />
				{listOpen ? <SearchBox flat value={q} onChangeText={setQ} placeholder={isGarment ? "Search name, barcode or brand" : "Search name or SKU"} /> : null}
				{!listOpen ? null : (
					<View style={{ gap: 8 }}>
						<Row between>
							<AppText size="sm" weight="bold" color="muted">{shown.length ? `Select all (${shown.length})` : isGarment ? "No available garments found" : "No products in stock found"}</AppText>
							{shown.length && src ? <Button label={shown.every((r) => picked.includes(r.id)) ? "Clear shown" : "Select shown"} size="sm" variant="ghost" onPress={selectAll} /> : null}
						</Row>
						{shown.map((r) => <PickRow key={r.id} title={r.title} subtitle={r.sub} on={picked.includes(r.id)} onPress={() => choose(r)} />)}
						{rows.length > shown.length ? <AppText size="sm" color="muted">Showing the first {shown.length} of {rows.length}. Search to narrow the list.</AppText> : null}
					</View>
				)}

				{errors.items ? <AppText size="xs" color="danger" accessibilityRole="alert">{errors.items}</AppText> : null}
				{problems.length ? (
					<View style={{ gap: 4 }}>
						{problems.map((p, k) => <AppText key={k} size="sm" color="danger">{p}</AppText>)}
					</View>
				) : null}
				{picked.length ? (
					<View style={{ gap: 8 }}>
						<Row between>
							<AppText weight="bold">{picked.length} {isGarment ? "garment" : "product"}{picked.length === 1 ? "" : "s"} to transfer</AppText>
							{picked.length > 1 ? <Button label="Clear all" size="sm" variant="ghost" onPress={() => setPicked([])} /> : null}
						</Row>
						{picked.map((id) => {
							const r = pool.find((x) => x.id === id) ?? { id, title: (isGarment ? garments.find((g) => g.id === id)?.name : products.find((p) => p.id === id)?.name) ?? "", sub: "", max: isGarment ? 1 : products.find((p) => p.id === id)?.stock ?? 1 };
							const sub = r.sub || (isGarment ? garments.find((g) => g.id === id)?.bc : products.find((p) => p.id === id)?.sku) || "";
							return (
								<Row key={id}>
									<View style={{ flex: 1 }}>
										<AppText weight="semibold" numberOfLines={1}>{r.title}</AppText>
										<AppText size="sm" color="muted" numberOfLines={1}>{sub}</AppText>
									</View>
									{!isGarment ? <View style={{ width: 84 }}><TextField label="Units" keyboard="number-pad" value={qty[id] ?? "1"} onChange={(v) => setQty((cur) => ({ ...cur, [id]: v.replace(/\D/g, "") }))} error={Number(qty[id] || 0) < 1 || Number(qty[id] || 0) > r.max ? "1 to " + r.max : undefined} /></View> : null}
									<Button label="Remove" size="sm" variant="ghost" onPress={() => setPicked((cur) => cur.filter((x) => x !== id))} />
								</Row>
							);
						})}
					</View>
				) : null}

				<SelectField label="Type" value={type} onChange={setType} options={TYPE_OPTIONS} />
				<DateField label="Transfer date" value={date} onChange={(v) => { setDate(v); setExpected((e) => (e && e < v ? "" : e)); }} hint={date > TODAY ? (isGarment ? "Future date: the garment stays put and moves on this day." : "Future date: it is scheduled for this day.") : undefined} />
				{type === "temporary" ? <DateField label="Expected return date" req error={errors.expected} min={date} value={expected} onChange={setExpected} /> : null}
				<TextField label="Note" multiline maxLength={250} value={note} onChange={setNote} />
			</Sheet>
			<CameraScanner visible={camera} onClose={() => setCamera(false)} onScanned={(code) => { setCamera(false); addByCode(code); }} />
		</>
	);
}
