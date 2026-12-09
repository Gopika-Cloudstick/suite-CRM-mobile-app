import { useMemo, useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField } from "@/common/components/ui/Fields";
import { PickRow, Row, Stack } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { useAllBookings, useCfg, useGarments } from "@/common/hooks/useLookups";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import type { Booking } from "../types/booking.types";
import { canBook } from "../utils/bookingMath";
import { CameraScanner } from "./wizard/CameraScanner";

interface Props {
	booking: Booking;
	/** Garments already on the invoice, or chosen in this picker: shown as added. */
	selectedIds: string[];
	onAdd: (gid: string) => void;
	/** Garments the picker may take back off (the ones chosen in it, never the ones already on the invoice). */
	onRemove?: (gid: string) => void;
	removableIds?: string[];
}

const PAGE = 20;
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
const uniq = (v: string[]) => [...new Set(v.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

// The website's garment picker: the garments free at the booking's branch for its dates, with search (name, barcode or brand), a barcode
// scan and category, size and colour filters. A garment is added with one tap; the ones already chosen show as Added.
export function GarmentPicker({ booking: b, selectedIds, onAdd, onRemove, removableIds }: Props) {
	const garments = useGarments();
	const allBookings = useAllBookings();
	const cfg = useCfg();
	const [q, setQ] = useState("");
	const [cat, setCat] = useState("");
	const [size, setSize] = useState("");
	const [color, setColor] = useState("");
	const [shown, setShown] = useState(PAGE);
	const [scan, setScan] = useState(false);

	const free = useMemo(() => garments.filter((x) => x.branch === b.branch && canBook(x, b.pickup, b.ret, allBookings, cfg.bufferDays, b.id)), [garments, allBookings, cfg.bufferDays, b]);
	const words = norm(q).split(/\s+/).filter(Boolean);
	const rows = free.filter((x) => {
		if ((cat && x.cat !== cat) || (size && x.size !== size) || (color && x.color !== color)) return false;
		const hay = norm([x.id, x.bc, x.name, x.brand, x.cat, x.size, x.color].join(" "));
		return words.every((w) => hay.includes(w));
	});
	const filtered = !!(cat || size || color || q);
	const opts = (list: string[], all: string): [string, string][] => [["", all], ...list.map((v) => [v, v] as [string, string])];

	const toggle = (gid: string) => {
		if (!selectedIds.includes(gid)) return onAdd(gid);
		if (onRemove && (removableIds ?? selectedIds).includes(gid)) return onRemove(gid);
		toast("Already on the invoice");
	};
	const scanned = (code: string) => {
		setScan(false);
		const hit = garments.find((x) => x.bc === code.trim().toUpperCase() && x.branch === b.branch && x.active);
		if (!hit) return toast("No garment with that barcode is available in this branch");
		if (!free.some((x) => x.id === hit.id)) return toast(hit.name + " (" + hit.bc + ") is not available for these dates");
		if (selectedIds.includes(hit.id)) return toast(hit.name + " is already added");
		onAdd(hit.id);
		toast(hit.name + " added");
	};

	return (
		<Stack>
			<Row>
				<SearchBox flat value={q} onChangeText={(v) => { setQ(v); setShown(PAGE); }} placeholder="Search name, barcode or brand" />
				<Button icon="scan" variant="ghost" square accessibilityLabel="Scan barcode" onPress={() => setScan(true)} />
			</Row>
			<SelectField label="Category" value={cat} onChange={(v) => { setCat(v); setShown(PAGE); }} options={opts(uniq(free.map((x) => x.cat)), "All categories")} />
			<Row gap={8}>
				<View style={{ flex: 1 }}><SelectField label="Size" value={size} onChange={(v) => { setSize(v); setShown(PAGE); }} options={opts(uniq(free.map((x) => x.size)), "All sizes")} /></View>
				<View style={{ flex: 1 }}><SelectField label="Colour" value={color} onChange={(v) => { setColor(v); setShown(PAGE); }} options={opts(uniq(free.map((x) => x.color)), "All colours")} /></View>
			</Row>
			{filtered ? <Button label="Clear filters" variant="ghost" size="sm" onPress={() => { setQ(""); setCat(""); setSize(""); setColor(""); setShown(PAGE); }} /> : null}
			{rows.length ? rows.slice(0, shown).map((x) => {
				const on = selectedIds.includes(x.id);
				return (
					<PickRow key={x.id} title={x.name} subtitle={[x.cat, x.size && "Size " + x.size, x.color].filter(Boolean).join(" / ") + "\n" + x.bc} on={on}
						leading={<GarmentThumb image={x.shown} hex={x.hex} size={52} />}
						right={<View style={{ alignItems: "flex-end", gap: 2 }}><AppText weight="bold">{money(x.rent)}</AppText><AppText size="sm" color={on ? "muted" : "primary"} weight="semibold">{on ? (onRemove && (removableIds ?? selectedIds).includes(x.id) ? "Remove" : "Added") : "Add"}</AppText></View>}
						onPress={() => toggle(x.id)} />
				);
			}) : <AppText color="muted">{filtered ? "No garments match your search." : "No garments are free at this branch for these dates."}</AppText>}
			{rows.length > shown ? <Button label={`Show more (${rows.length - shown} more)`} variant="ghost" onPress={() => setShown((n) => n + PAGE)} /> : null}
			<CameraScanner visible={scan} onClose={() => setScan(false)} onScanned={scanned} />
		</Stack>
	);
}

interface AddProps {
	booking: Booking;
	visible: boolean;
	/** Garments already on the invoice. */
	onInvoice: string[];
	/** Garments chosen here so far (added to the invoice when it is saved). */
	chosen: string[];
	onAdd: (gid: string) => void;
	onRemove: (gid: string) => void;
	onClose: () => void;
}

/** "Add garments to the invoice": the picker, then Done. The chosen garments show on the invoice and are saved with it. */
export function AddGarmentsSheet({ booking, visible, onInvoice, chosen, onAdd, onRemove, onClose }: AddProps) {
	return (
		<Sheet visible={visible} title="Add garments to the invoice" onClose={onClose} footer={<Button label={"Done" + (chosen.length ? ` (${chosen.length} added)` : "")} block onPress={onClose} />}>
			<GarmentPicker booking={booking} selectedIds={[...onInvoice, ...chosen]} removableIds={chosen} onAdd={onAdd} onRemove={onRemove} />
		</Sheet>
	);
}
