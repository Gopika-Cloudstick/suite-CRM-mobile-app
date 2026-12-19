import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Icon } from "@/common/components/ui/Icon";
import { PickRow, Row } from "@/common/components/ui/Rows";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { Sheet } from "@/common/components/ui/Sheet";
import { garmentAccessoriesOnServer } from "@/common/api/writes";
import { useAccessoryStock, useCan, useGarments, useScope } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useTheme } from "@/common/theme/ThemeProvider";
import { AccessorySheet } from "@/modules/inventory/components/InventorySheets";
import type { AccessoryItem } from "@/modules/inventory/types/inventory.types";
import { accessoriesOfBranch, canChangeGarmentAccessories, homeBranchOf } from "@/modules/inventory/utils/accessories";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addBookingItems, exchangeItem, removeBookingItem, setItemAccessories, setItemPrice } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { accText, baseRent, itemRent } from "../utils/bookingMath";
import { AccessoryStepper } from "./AccessoryStepper";
import { GarmentPicker } from "./GarmentPicker";

export type ItemOp = { kind: "price" | "acc" | "swap" | "remove"; gid: string } | { kind: "add"; gid: "" } | null;

interface Props {
	booking: Booking;
}

interface SheetsProps {
	booking: Booking;
	op: ItemOp;
	onClose: () => void;
	/** Called after a change was accepted, once the sheet has closed. */
	onChanged?: () => void;
}

// The sheets behind every change the website allows on a garment before handover: a higher price, other accessories, an exchange for
// another garment, removal (never the last one, authorised by a manager) and extra garments. Each change asks for a reason, goes on the
// timeline and bills the invoice again. The caller decides what opens them (the garment list of a booking, or the editable invoice).
export function ItemOpSheets({ booking: b, op, onClose: close, onChanged }: SheetsProps) {
	const dispatch = useAppDispatch();
	const garments = useGarments();
	const stock = useAccessoryStock();
	const [price, setPrice] = useState("");
	const [reason, setReason] = useState("");
	const [acc, setAcc] = useState<string[]>([]);
	const [pick, setPick] = useState<string[]>([]);
	const [swapAcc, setSwapAcc] = useState<string[]>([]);
	const [newAcc, setNewAcc] = useState(false);
	const [pickAcc, setPickAcc] = useState(false);
	const [chosen, setChosen] = useState<string[]>([]);
	const [editAcc, setEditAcc] = useState<AccessoryItem | null>(null);
	const { colors } = useTheme();
	const mayChange = useCan()("Inventory", "change");
	const scope = useScope();
	const catalogue = useAppSelector((x) => x.inventory.accessories);
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const active = b.items.filter((i) => i.status !== "removed");
	const item = op && op.gid ? active.find((i) => i.gid === op.gid) : undefined;
	const g = item ? gOf(item.gid) : undefined;
	// Accessories that exist but are not on this garment yet: they can be added to it, as on the website.
	// Every branch keeps its own accessories: only the garment's own branch's can be added, and a branch user cannot add to a garment on loan.
	const mayChangeAcc = mayChange && (!g || canChangeGarmentAccessories(scope, g));
	const unlinked = g ? accessoriesOfBranch(catalogue, homeBranchOf(g)).filter((a) => a.active && !g.acc.some((x) => x.id === a.id)) : [];
	// What an exchange bills: the higher of the two rents, plus the new garment's accessories, against what was billed for the old one.
	const newG = pick[0] ? garments.find((x) => x.id === pick[0]) : undefined;
	const billed = newG && item && g ? Math.max(baseRent(item, g), newG.rent) : 0;
	const extra = newG && item && g ? billed + swapAcc.reduce((t, a) => t + (newG.acc.find((x) => x.id === a)?.price ?? 0), 0) - itemRent(item, g) : 0;
	const reset = () => { setPrice(""); setReason(""); setPick([]); setSwapAcc([]); setAcc(item?.acc ?? []); };
	useOnOpen(!!op, reset);

	const run = (message: string) => {
		if (message) return toast(message);
		close();
		toast("Booking updated");
		onChanged?.();
	};

	return (
		<>
			<Sheet
				visible={op?.kind === "price"}
				title={"Change rent" + (g ? ": " + g.name : "")}
				onClose={close}
				footer={<Button label="Save price" block onPress={() => op && run(dispatch(setItemPrice(b.id, op.gid, Number(price), reason)))} />}
			>
				{item && g ? <AppText color="muted">Booked at {money(baseRent(item, g))}. The rent can be raised, not lowered; use a discount to lower the bill.</AppText> : null}
				<TextField label="New rent (₹)" req keyboard="decimal-pad" value={price} onChange={(v) => setPrice(v.replace(/[^\d.]/g, ""))} />
				<TextField label="Reason" req multiline value={reason} onChange={setReason} />
			</Sheet>

			<Sheet
				visible={op?.kind === "acc"}
				title={"Accessories of " + (g?.name ?? "garment")}
				onClose={close}
				footer={<Button label="Save" block onPress={() => op && run(dispatch(setItemAccessories(b.id, op.gid, acc, reason)))} />}
			>
				{g ? (
					<>
						<Row>
							<AppText weight="bold" style={{ flex: 1 }}>Accessories</AppText>
							{mayChangeAcc && unlinked.length ? <Button label="Add existing" icon="plus" variant="ghost" size="sm" onPress={() => { setChosen([]); setPickAcc(true); }} /> : null}
							{mayChangeAcc ? <Button label="Add new" icon="plus" variant="ghost" size="sm" onPress={() => setNewAcc(true)} /> : null}
						</Row>
						{g.acc.length === 0 ? <AppText color="muted">No accessories for this garment yet</AppText> : g.acc.map((a) => {
							const n = acc.filter((x) => x === a.id).length;
							const cap = stock[a.id] == null ? Infinity : stock[a.id] + (item?.acc.filter((y) => y === a.id).length ?? 0);
							const catalogued = catalogue.find((c) => c.id === a.id);
							return (
								<View key={a.id} style={{ borderWidth: 1, borderColor: n ? colors.primary : colors.border, borderRadius: 12, padding: 10, gap: 6 }}>
									<Pressable onPress={() => setAcc((cur) => (n ? cur.filter((x) => x !== a.id) : [...cur, a.id]))} accessibilityRole="checkbox" accessibilityState={{ checked: n > 0 }} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
										<View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: n ? colors.primary : colors.border, backgroundColor: n ? colors.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
											{n ? <Icon name="check" size={14} color={colors.surface} /> : null}
										</View>
										<AppText weight="semibold" style={{ flex: 1 }}>{a.name}</AppText>
										<AppText weight="bold">{money(a.price)}</AppText>
									</Pressable>
									{n || (mayChange && catalogued) ? (
										<Row gap={8}>
											{n ? <>
												<Button label="−" variant="ghost" size="sm" disabled={n <= 1} accessibilityLabel={"Fewer " + a.name} onPress={() => setAcc((cur) => { const at = cur.lastIndexOf(a.id); return cur.filter((_, i) => i !== at); })} />
												<AppText weight="bold" style={{ minWidth: 20 }} align="center">{n}</AppText>
												<Button label="+" variant="ghost" size="sm" disabled={n >= cap} accessibilityLabel={"More " + a.name} onPress={() => (n >= cap ? toast("Only " + cap + " in stock") : setAcc((cur) => [...cur, a.id]))} />
												{Number.isFinite(cap) ? <AppText size="sm" color="muted">{cap} in stock</AppText> : null}
											</> : null}
											<View style={{ flex: 1 }} />
											{mayChange && catalogued ? <Button label="Edit" variant="ghost" size="sm" onPress={() => setEditAcc(catalogued)} /> : null}
										</Row>
									) : null}
								</View>
							);
						})}
						<AppText>Accessories total: <AppText weight="bold">{money(g.acc.reduce((t, a) => t + a.price * acc.filter((x) => x === a.id).length, 0))}</AppText></AppText>
					</>
				) : null}
				<TextField label="Reason (optional)" multiline value={reason} onChange={setReason} />
				<AppText size="sm" color="muted">The invoice is updated with the new accessories.</AppText>
			</Sheet>
			<Sheet
				visible={pickAcc}
				title="Add existing accessory"
				onClose={() => setPickAcc(false)}
				footer={<Button label={chosen.length ? "Add " + chosen.length + " selected" : "Add selected"} block disabled={!chosen.length} onPress={() => {
					if (g) {
						const picked = catalogue.filter((a) => chosen.includes(a.id));
						garmentAccessoriesOnServer(g.id, [...g.acc.map((x) => x.id), ...picked.map((a) => a.id)], picked.length === 1 ? "Accessory " + picked[0].name + " added to this garment" : picked.length + " accessories added to this garment");
						setAcc((cur) => [...cur, ...picked.map((a) => a.id)]);
					}
					setPickAcc(false); setChosen([]);
				}} />}
			>
				{unlinked.map((a) => (
					<PickRow key={a.id} title={a.name} subtitle={a.available != null ? a.available + " in stock" : undefined} right={<AppText weight="bold">{money(a.price)}</AppText>} on={chosen.includes(a.id)} onPress={() => setChosen((cur) => (cur.includes(a.id) ? cur.filter((y) => y !== a.id) : [...cur, a.id]))} />
				))}
			</Sheet>
			<AccessorySheet visible={newAcc} accessory={null} branch={g ? homeBranchOf(g) : undefined} onClose={() => setNewAcc(false)} onSaved={(a) => { if (g) { garmentAccessoriesOnServer(g.id, [...g.acc.map((x) => x.id), a.id], "Accessory " + a.name + " added to this garment"); setAcc((cur) => [...cur, a.id]); } }} />
			<AccessorySheet visible={editAcc !== null} accessory={editAcc} onClose={() => setEditAcc(null)} />

			<Sheet
				visible={op?.kind === "swap"}
				title={"Exchange " + (g?.name ?? "garment")}
				onClose={close}
				footer={<Button label="Exchange" block onPress={() => op && run(pick[0] ? dispatch(exchangeItem(b.id, op.gid, pick[0], reason, swapAcc)) : "Pick the new garment from the list below")} />}
			>
				<TextField label="Reason" req multiline value={reason} onChange={setReason} />
				{newG && item && g ? (
					<View style={{ gap: 8 }}>
						<AppText weight="bold">New garment: {newG.name} ({newG.bc}), price {money(newG.rent)}</AppText>
						{newG.acc.length ? <AccessoryStepper garment={newG} value={swapAcc} onChange={setSwapAcc} max={(id) => (stock[id] == null ? Infinity : stock[id])} /> : null}
						<AppText>Billed rent: <AppText weight="bold">{money(billed)}</AppText>{extra > 0 ? <AppText weight="bold">{" | Customer pays " + money(extra) + " more"}</AppText> : " | No extra amount to collect"}</AppText>
					</View>
				) : null}
				{op?.kind === "swap" ? <GarmentPicker booking={b} selectedIds={[...active.map((i) => i.gid), ...pick]} removableIds={pick} onAdd={(id) => { setPick([id]); setSwapAcc([]); }} onRemove={() => { setPick([]); setSwapAcc([]); }} /> : null}
			</Sheet>

			<Sheet
				visible={op?.kind === "add"}
				title="Add garments"
				onClose={close}
				footer={<Button label={pick.length ? `Add ${pick.length} garment${pick.length > 1 ? "s" : ""}` : "Add garments"} block onPress={() => run(dispatch(addBookingItems(b.id, pick, reason)))} />}
			>
				{op?.kind === "add" ? <GarmentPicker booking={b} selectedIds={[...active.map((i) => i.gid), ...pick]} removableIds={pick} onAdd={(id) => setPick((cur) => [...cur, id])} onRemove={(id) => setPick((cur) => cur.filter((x) => x !== id))} /> : null}
				<TextField label="Reason (optional)" multiline value={reason} onChange={setReason} />
			</Sheet>

			<ReasonSheet
				visible={op?.kind === "remove"}
				title={"Remove" + (g ? " " + g.name : "")}
				text="The garment goes back to stock and the invoice is billed again without it. A manager must authorise this."
				label="Remove garment"
				onClose={close}
				onConfirm={(r) => op && run(dispatch(removeBookingItem(b.id, op.gid, r)))}
			/>
		</>
	);
}

// The garments of a booking, each with the changes above.
export function BookingItemsEditor({ booking: b }: Props) {
	const garments = useGarments();
	const [op, setOp] = useState<ItemOp>(null);
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const active = b.items.filter((i) => i.status !== "removed");

	return (
		<>
			<View style={{ gap: 10 }}>
				<AppText weight="bold">Garments</AppText>
				{active.map((it) => {
					const gar = gOf(it.gid);
					return (
						<View key={it.gid} style={{ gap: 8 }}>
							<Row>
								<GarmentThumb image={gar.shown} hex={gar.hex} size={44} />
								<View style={{ flex: 1 }}>
									<AppText weight="semibold" numberOfLines={1}>{gar.name}</AppText>
									<AppText size="sm" color="muted" numberOfLines={1}>{gar.bc}{it.acc.length ? " · + " + accText(gar, it.acc) : ""}</AppText>
								</View>
								<AppText weight="bold">{money(itemRent(it, gar))}</AppText>
							</Row>
							<Row gap={8}>
								<Button label="Price" size="sm" variant="ghost" flex={1} onPress={() => setOp({ kind: "price", gid: it.gid })} />
								<Button label="Accessories" size="sm" variant="ghost" flex={1} disabled={!gar.acc.length} onPress={() => setOp({ kind: "acc", gid: it.gid })} />
								<Button label="Exchange" size="sm" variant="ghost" flex={1} onPress={() => setOp({ kind: "swap", gid: it.gid })} />
								<Button label="Remove" size="sm" variant="danger" flex={1} onPress={() => setOp({ kind: "remove", gid: it.gid })} />
							</Row>
						</View>
					);
				})}
				<Button label="Add garments" icon="plus" variant="ghost" size="sm" onPress={() => setOp({ kind: "add", gid: "" })} />
			</View>

			<ItemOpSheets booking={b} op={op} onClose={() => setOp(null)} />
		</>
	);
}
