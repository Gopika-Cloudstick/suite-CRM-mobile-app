import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { PickRow, Row } from "@/common/components/ui/Rows";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { Sheet } from "@/common/components/ui/Sheet";
import { useAccessoryStock, useAllBookings, useCfg, useGarments } from "@/common/hooks/useLookups";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { addBookingItems, exchangeItem, removeBookingItem, setItemAccessories, setItemPrice } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { accText, baseRent, canBook, itemRent } from "../utils/bookingMath";
import { AccessoryStepper } from "./AccessoryStepper";

type Op = { kind: "price" | "acc" | "swap" | "remove"; gid: string } | { kind: "add"; gid: "" } | null;

interface Props {
	booking: Booking;
}

// The garments of a booking, each with the changes the website allows before handover: a higher price, other accessories,
// an exchange for another garment, removal (never the last one, authorised by a manager) and extra garments.
// Each change asks for a reason, goes on the timeline and bills the invoice again.
export function BookingItemsEditor({ booking: b }: Props) {
	const dispatch = useAppDispatch();
	const garments = useGarments();
	const stock = useAccessoryStock();
	const allBookings = useAllBookings();
	const cfg = useCfg();
	const [op, setOp] = useState<Op>(null);
	const [price, setPrice] = useState("");
	const [reason, setReason] = useState("");
	const [acc, setAcc] = useState<string[]>([]);
	const [pick, setPick] = useState<string[]>([]);
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const active = b.items.filter((i) => i.status !== "removed");
	const item = op && op.gid ? active.find((i) => i.gid === op.gid) : undefined;
	const g = item ? gOf(item.gid) : undefined;
	// Garments that can be put on this booking: free ones at the booking's branch, not already on it.
	const free = garments.filter((x) => x.branch === b.branch && canBook(x, b.pickup, b.ret, allBookings, cfg.bufferDays, b.id) && !active.some((i) => i.gid === x.id));
	const close = () => setOp(null);
	const reset = () => { setPrice(""); setReason(""); setPick([]); setAcc(item?.acc ?? []); };
	useOnOpen(!!op, reset);

	const run = (message: string) => {
		if (message) return toast(message);
		close();
		toast("Booking updated");
	};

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
				title={"Accessories" + (g ? ": " + g.name : "")}
				onClose={close}
				footer={<Button label="Save accessories" block onPress={() => op && run(dispatch(setItemAccessories(b.id, op.gid, acc, reason)))} />}
			>
				{g ? <AccessoryStepper garment={g} value={acc} onChange={setAcc} max={(id) => (stock[id] == null ? Infinity : stock[id] + (item?.acc.filter((y) => y === id).length ?? 0))} /> : null}
				<TextField label="Reason" req multiline value={reason} onChange={setReason} />
			</Sheet>

			<Sheet
				visible={op?.kind === "swap"}
				title={"Exchange" + (g ? ": " + g.name : "")}
				onClose={close}
				footer={<Button label="Exchange garment" block onPress={() => op && run(pick[0] ? dispatch(exchangeItem(b.id, op.gid, pick[0], reason)) : "Pick the garment to exchange it for")} />}
			>
				<AppText color="muted">The new garment is billed at the higher of the two rents.</AppText>
				{free.length ? free.map((x) => (
					<PickRow key={x.id} title={x.name} subtitle={`${x.bc} · ${x.size} · ${x.color}`} on={pick[0] === x.id} leading={<GarmentThumb image={x.shown} hex={x.hex} size={44} />} right={<AppText weight="bold">{money(x.rent)}</AppText>} onPress={() => setPick([x.id])} />
				)) : <AppText color="muted">No other garment is available at this branch for these dates.</AppText>}
				<TextField label="Reason" req multiline value={reason} onChange={setReason} />
			</Sheet>

			<Sheet
				visible={op?.kind === "add"}
				title="Add garments"
				onClose={close}
				footer={<Button label={pick.length ? `Add ${pick.length} garment${pick.length > 1 ? "s" : ""}` : "Add garments"} block onPress={() => run(dispatch(addBookingItems(b.id, pick, reason)))} />}
			>
				{free.length ? free.map((x) => (
					<PickRow key={x.id} title={x.name} subtitle={`${x.bc} · ${x.size} · ${x.color}`} on={pick.includes(x.id)} leading={<GarmentThumb image={x.shown} hex={x.hex} size={44} />} right={<AppText weight="bold">{money(x.rent)}</AppText>} onPress={() => setPick((cur) => (cur.includes(x.id) ? cur.filter((y) => y !== x.id) : [...cur, x.id]))} />
				)) : <AppText color="muted">No garment is available at this branch for these dates.</AppText>}
				<TextField label="Reason" req multiline value={reason} onChange={setReason} />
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
