import { transfersCreateOnServer } from "@/common/api/writes";
import { productMatches } from "@/modules/sales/utils/saleMath";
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
	const [qty, setQty] = useState<Record<string, string>>({});
	useOnOpen(visible, () => { setFrom(scope.all ? "" : branch.id); setTo(""); setType("temporary"); setDate(TODAY); setExpected(""); setNote(""); setQ(""); setScan(""); setPicked([]); setQty({}); setListOpen(false); });

	const src = scope.all ? from : branch.id;
	const isGarment = kind === "garment";
	const busy = new Set(transfers.filter((t) => t.status === "active" || t.status === "scheduled").map((t) => t.garment ?? t.code));
	const query = q.trim().toLowerCase();

	// What can be chosen: garments at the source branch that are in stock or booked (not out with a customer, not already moving).
	const garmentRows = garments.filter((g) => g.branch === src && MOVABLE.includes(g.status) && !busy.has(g.id) && !busy.has(g.bc) && (g.name + " " + g.bc + " " + g.id + " " + g.brand).toLowerCase().includes(query));
	const productRows = products.filter((p) => p.stock > 0 && productMatches(p, query));
	const rows = (isGarment ? garmentRows : productRows).map((x) => ({ id: x.id, title: x.name, sub: isGarment ? `${(x as (typeof garmentRows)[number]).bc} · ${(x as (typeof garmentRows)[number]).size} · ${(x as (typeof garmentRows)[number]).color}` : `${(x as (typeof productRows)[number]).sku} · ${(x as (typeof productRows)[number]).stock} in stock`, max: isGarment ? 1 : (x as (typeof productRows)[number]).stock }));
	const shown = rows.slice(0, 60);

	const toggle = (id: string) => {
		if (!picked.includes(id) && picked.length >= MAX_TRANSFER_ITEMS) return toast("A transfer can hold at most " + MAX_TRANSFER_ITEMS);
		setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
		if (!isGarment) setQty((cur) => ({ ...cur, [id]: cur[id] ?? "1" }));
	};
	const selectAll = () => {
		const ids = shown.map((r) => r.id);
		const all = ids.every((id) => picked.includes(id));
		setPicked(all ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])].slice(0, MAX_TRANSFER_ITEMS));
	};
	const addByCode = (code: string) => {
		const c = code.trim().toUpperCase();
		if (!c) return;
		if (!src) return toast("Choose the source branch first");
		const hit = isGarment ? garments.find((g) => g.bc === c && g.branch === src && MOVABLE.includes(g.status) && !busy.has(g.id) && !busy.has(g.bc)) : products.find((p) => p.sku.toUpperCase() === c && p.stock > 0);
		if (!hit) return toast(isGarment ? "No garment with that barcode can be transferred from this branch" : "No product with that SKU is in stock");
		if (picked.includes(hit.id)) return toast("Already in the list");
		toggle(hit.id);
		setScan("");
		toast(hit.name + " added");
	};

	const save = () => {
		if (!src) return toast("Choose the source branch");
		if (!to) return toast("Choose the destination branch");
		if (!picked.length) return toast("Add at least one " + (isGarment ? "garment" : "product"));
		if (type === "temporary" && !expected) return toast("Expected return date is required for a temporary transfer");
		void transfersCreateOnServer({ kind, toId: to, items: picked.map((id) => ({ id, qty: isGarment ? undefined : Number(qty[id] || 0) })), type: type as "temporary" | "permanent", date, expected, note }).then((r) => { if (r) onClose(); });
	};

	return (
		<>
			<Sheet
				visible={visible}
				title={isGarment ? "New stock transfer" : "New product transfer"}
				onClose={onClose}
				footer={<Button label={picked.length > 1 ? `Transfer ${picked.length} ${isGarment ? "garments" : "products"}` : "Transfer"} block onPress={save} />}
			>
				{scope.all ? <SelectField label="Source branch" req value={from} onChange={(v) => { setFrom(v); setTo((t) => (t === v ? "" : t)); setPicked([]); }} options={branches.map((b) => [b.id, b.name])} placeholder="Choose branch" /> : <TextField label="Source branch" value={branch.name} onChange={() => undefined} disabled />}
				<SelectField label="Destination branch" req value={to} onChange={setTo} options={branches.filter((b) => b.id !== src).map((b) => [b.id, b.name])} placeholder="Choose branch" />

				<Row>
					<View style={{ flex: 1 }}><TextField label={isGarment ? "Scan a barcode" : "Scan a SKU"} value={scan} onChange={setScan} autoCapitalize="characters" placeholder="Type it, then press done" onSubmit={() => addByCode(scan)} /></View>
					<View style={{ paddingTop: 22 }}><Button icon="scan" square accessibilityLabel="Scan with camera" onPress={() => setCamera(true)} /></View>
				</Row>
				<Button label={listOpen ? (isGarment ? "Hide Garment List" : "Hide Product List") : "Select Multiple Products"} variant="ghost" block onPress={() => setListOpen((v) => !v)} />
				{listOpen ? <SearchBox flat value={q} onChangeText={setQ} placeholder={isGarment ? "Search name, barcode or brand" : "Search name or SKU"} /> : null}
				{!listOpen ? null : !src && isGarment ? (
					<AppText size="sm" color="muted">Choose the source branch first to see its garments.</AppText>
				) : (
					<View style={{ gap: 8 }}>
						<Row between>
							<AppText size="sm" weight="bold" color="muted">{shown.length ? `Select all (${shown.length})` : isGarment ? "No available garments found" : "No products in stock found"}</AppText>
							{shown.length ? <Button label={shown.every((r) => picked.includes(r.id)) ? "Clear shown" : "Select shown"} size="sm" variant="ghost" onPress={selectAll} /> : null}
						</Row>
						{shown.map((r) => <PickRow key={r.id} title={r.title} subtitle={r.sub} on={picked.includes(r.id)} onPress={() => toggle(r.id)} />)}
						{rows.length > shown.length ? <AppText size="sm" color="muted">Showing the first {shown.length} of {rows.length}. Search to narrow the list.</AppText> : null}
					</View>
				)}

				{picked.length ? (
					<View style={{ gap: 8 }}>
						<Row between>
							<AppText weight="bold">{picked.length} {isGarment ? "garment" : "product"}{picked.length === 1 ? "" : "s"} to transfer</AppText>
							{picked.length > 1 ? <Button label="Clear all" size="sm" variant="ghost" onPress={() => setPicked([])} /> : null}
						</Row>
						{picked.map((id) => {
							const r = rows.find((x) => x.id === id) ?? { id, title: (isGarment ? garments.find((g) => g.id === id)?.name : products.find((p) => p.id === id)?.name) ?? "", sub: "", max: isGarment ? 1 : products.find((p) => p.id === id)?.stock ?? 1 };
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
				{type === "temporary" ? <DateField label="Expected return date" req min={date} value={expected} onChange={setExpected} /> : null}
				<TextField label="Note" multiline maxLength={250} value={note} onChange={setNote} />
			</Sheet>
			<CameraScanner visible={camera} onClose={() => setCamera(false)} onScanned={(code) => { setCamera(false); addByCode(code); }} />
		</>
	);
}
