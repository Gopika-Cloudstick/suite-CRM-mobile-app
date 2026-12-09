import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { invoiceDetail, invoiceUpdateOnServer } from "@/common/api/writes";
import { numId } from "@/common/api/mappers";
import { writesSettled } from "@/common/api/sync";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Toast } from "@/common/components/ui/Toast";
import { useAccessoryStock, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes } from "@/common/theme/tokens";
import { round2 } from "@/common/utils/discount";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { AccessoryStepper } from "@/modules/bookings/components/AccessoryStepper";
import { ItemOpSheets, type ItemOp } from "@/modules/bookings/components/BookingItemsEditor";
import { AddGarmentsSheet } from "@/modules/bookings/components/GarmentPicker";
import { addBookingItems, setItemAccessories } from "@/modules/bookings/store/bookingThunks";
import { useAppDispatch } from "@/store/hooks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
	/** Called after something was saved, so the invoice PDF behind is read again. */
	onSaved: () => void;
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ") : "");

// Edit invoice, as on the website: the invoice itself, with the rent of each garment written straight into its row, and Edit accessory,
// Exchange and Remove under the garment, + Add garment under the list. The totals follow every keystroke; Save invoice sends the changed
// rents with the reason in one request and the invoice number stays the same. Everything shown is read from the server.
export function InvoiceEditor({ booking: b, visible, onClose, onSaved }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const garments = useGarments();
	const stock = useAccessoryStock();
	const dispatch = useAppDispatch();
	const no = b.invoice?.no ?? "";
	const [d, setD] = useState<any>(null);
	const [rents, setRents] = useState<Record<number, string>>({});
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");
	const [err, setErr] = useState("");
	const [showErr, setShowErr] = useState(false);
	const [saving, setSaving] = useState(false);
	const [op, setOp] = useState<ItemOp>(null);
	// Garments added on this screen: they are put on the invoice, with their rent, when it is saved.
	const [drafts, setDrafts] = useState<{ gid: string; rent: string; acc: string[] }[]>([]);
	const [adding, setAdding] = useState(false);

	const load = useCallback(async (keepRents = false) => {
		try {
			const x = await invoiceDetail(no);
			setD(x);
			setRents((prev) => Object.fromEntries((x.editable_lines ?? []).map((l: any) => [l.garment_id, keepRents && prev[l.garment_id] !== undefined ? prev[l.garment_id] : String(l.rent_price)])));
			if (!keepRents) { setReason(""); setNotes(x.notes ?? ""); setShowErr(false); }
			setErr("");
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Could not load the invoice");
		}
	}, [no]);
	useEffect(() => {
		if (!visible || !no) return;
		const t = setTimeout(() => { setD(null); setOp(null); setDrafts([]); setAdding(false); void load(); }, 0);
		return () => clearTimeout(t);
	}, [visible, no, load]);

	const live = d?.status === "active";
	const lines: Map<number, any> = useMemo(() => new Map<number, any>((d?.editable_lines ?? []).map((l: any) => [l.garment_id, l])), [d]);
	const items: any[] = d?.items ?? [];
	// The first line of each editable garment is the one whose rate can be typed over (the lines after it are its accessories).
	const rateLines = useMemo(() => { const seen = new Set<number>(); const ids = new Set<number>(); for (const it of items) if (it.garment_id !== null && lines.has(it.garment_id) && !seen.has(it.garment_id)) { seen.add(it.garment_id); ids.add(it.id); } return ids; }, [items, lines]);
	const rateOf = (gid: number, fallback: number) => (rents[gid] !== undefined && rents[gid] !== "" ? Number(rents[gid]) : fallback);
	const low = (gid: number) => { const l = lines.get(gid); return !!l && rateOf(gid, l.rent_price) < Number(l.min_rent_price); };
	const changed = [...lines.values()].filter((l) => rents[l.garment_id] !== undefined && Number(rents[l.garment_id]) !== Number(l.rent_price));
	const draftG = (gid: string) => garments.find((g) => g.id === gid)!;
	const draftLow = (x: (typeof drafts)[number]) => !(Number(x.rent) >= draftG(x.gid).rent);
	const draftAcc = (x: (typeof drafts)[number]) => x.acc.reduce((t, a) => t + (draftG(x.gid).acc.find((y) => y.id === a)?.price ?? 0), 0);
	const draftsChanged = drafts.some((x) => Number(x.rent) !== draftG(x.gid).rent);
	const anyLow = [...lines.keys()].some(low) || drafts.some(draftLow);
	const notesChanged = !!d && notes.trim() !== String(d.notes ?? "").trim();

	// The totals as the server will work them out, so they follow the rents as they are typed.
	const t = useMemo(() => {
		if (!d) return null;
		let sub = 0;
		for (const it of items) sub += (it.garment_id !== null && rateLines.has(it.id) ? rateOf(it.garment_id, it.unit_price) : it.unit_price) * it.quantity;
		for (const x of drafts) sub += (Number(x.rent) || 0) + draftAcc(x);
		const pct = (d.discounts ?? []).filter((x: any) => x.status === "approved").reduce((s: number, x: any) => s + Number(x.percent), 0);
		const disc = round2((sub * pct) / 100);
		const taxable = Math.max(0, sub - disc);
		const tax = round2((taxable * Number(d.tax_percent || 0)) / 100);
		const total = round2(taxable + tax + Number(d.late_fee_amount || 0) + Number(d.damage_amount || 0));
		return { sub: round2(sub), disc, taxable: round2(taxable), tax, total, balance: Math.max(0, round2(total - Number(d.paid_amount || 0))) };
	}, [d, rents, drafts]);
	const pending = (d?.discounts ?? []).filter((x: any) => x.status === "pending").reduce((s: number, x: any) => s + Number(x.amount), 0);

	const localGarment = (gid: number | null) => (gid === null ? undefined : garments.find((g) => numId(g.id) === gid));
	// An accessory line (the lines after a garment's first) can be taken off the invoice: the accessory leaves the garment's booking, as
	// in Edit accessory, and the invoice is billed again. A line that cannot be matched to an accessory of the garment gets no (X).
	const accessoryOf = (it: any) => {
		const g = localGarment(it.garment_id);
		const a = g ? [...g.acc].sort((x, y) => y.name.length - x.name.length).find((x) => String(it.description ?? "").startsWith(x.name)) : undefined;
		return g && a ? { g, a } : undefined;
	};
	const removeAccessory = (it: any) => {
		const m = accessoryOf(it);
		const cur = m ? b.items.find((x) => x.gid === m.g.id && x.status !== "removed") : undefined;
		if (!m || !cur) return;
		const why = dispatch(setItemAccessories(b.id, m.g.id, cur.acc.filter((x) => x !== m.a.id), "Accessory " + m.a.name + " removed from the invoice"));
		if (why) return setErr(why);
		void changedItems();
	};
	const detailOf = (id: number) => (d?.item_details ?? []).find((x: any) => x.item_id === id);

	const save = async () => {
		if (!d || saving) return;
		setShowErr(true);
		if ((changed.length || draftsChanged) && !reason.trim()) return;
		setSaving(true); setErr("");
		// Added garments go onto the booking first (the server then bills them), then every changed rent is sent in one request.
		if (drafts.length) {
			const why = dispatch(addBookingItems(b.id, drafts.map((x) => x.gid), "Added from the invoice", Object.fromEntries(drafts.map((x) => [x.gid, x.acc]))));
			if (why) { setSaving(false); return setErr(why); }
			await writesSettled();
		}
		const rentItems = [
			...changed.map((l) => ({ garment_id: l.garment_id, rent_price: Number(rents[l.garment_id]) })),
			...drafts.filter((x) => Number(x.rent) !== draftG(x.gid).rent).map((x) => ({ garment_id: numId(x.gid), rent_price: Number(x.rent) }))
		];
		const why = await invoiceUpdateOnServer(no, { reason: reason.trim() || "Rent set while adding a garment", notes: notes.trim(), items: rentItems });
		setSaving(false);
		if (why) return setErr(why);
		toast("Invoice updated, the invoice number is unchanged");
		setDrafts([]);
		await load();
		onSaved();
	};

	// After a garment was exchanged, removed, added or its accessories changed: wait for the server, then read the invoice again.
	const changedItems = async () => { await writesSettled(); await load(true); onSaved(); };

	const advance = Number(d?.advance_paid ?? 0);
	const fullyPaid = !!t && t.total > 0 && advance + 0.005 >= t.total;
	const branch = d?.branch;
	const address = branch ? [branch.address, branch.city, branch.pincode].filter(Boolean).join(", ") : "";
	const row = (label: string, value: string, o?: { bold?: boolean; color?: "danger" | "muted" }) => (
		<View key={label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 3 }}>
			<AppText size="sm" weight={o?.bold ? "bold" : "regular"} color={o?.color} style={{ flexShrink: 1 }}>{label}</AppText>
			<AppText size="sm" weight={o?.bold ? "bold" : "regular"} color={o?.color}>{value}</AppText>
		</View>
	);
	const card = { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, gap: 6 } as const;

	if (!b.invoice) return null;
	return (
		<Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
			<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top }}>
				<View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border }}>
					<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" }}>
						<Icon name="back" color={colors.text} />
					</Pressable>
					<AppText weight="bold" numberOfLines={1} style={{ flex: 1 }}>{"Edit invoice " + no}</AppText>
				</View>

				<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 24 }}>
					{!d ? <AppText color={err ? "danger" : "muted"} style={{ textAlign: "center", marginTop: 24 }}>{err || "Getting the invoice…"}</AppText> : (
						<>
							{!live ? <AppText color="danger">This invoice is {d.status}, so it can no longer be changed.</AppText> : <AppText size="sm" color="muted">Type a higher rent straight into the garment row. A rent below the booked price is rejected, and a higher rent raises the balance. The invoice number stays the same.</AppText>}

							<View style={card}>
								<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
									<View style={{ flex: 1 }}>
										{branch ? <AppText weight="bold">{branch.name}</AppText> : null}
										{address ? <AppText size="sm" color="muted">{address}</AppText> : null}
										{branch?.contact_number ? <AppText size="sm" color="muted">Tel: {branch.contact_number}</AppText> : null}
										{branch?.gst_id ? <AppText size="sm" color="muted">GSTIN: {branch.gst_id}</AppText> : null}
									</View>
									<View style={{ alignItems: "flex-end" }}>
										<AppText weight="bold">TAX INVOICE</AppText>
										<AppText size="sm">{d.invoice_number}</AppText>
										<AppText size="sm" color="muted">{dfmt(String(d.billing_date ?? "").slice(0, 10))}</AppText>
										<AppText size="sm" color="muted">{d.status === "changed" ? "Changed / Exchange" : cap(d.status)}</AppText>
									</View>
								</View>
							</View>

							<View style={card}>
								<AppText size="sm" color="muted">BILL TO</AppText>
								<AppText weight="bold">{d.customer_name}</AppText>
								<AppText size="sm" color="muted">Phone: {d.customer_phone}</AppText>
								{d.booking ? <AppText size="sm" color="muted" style={{ marginTop: 4 }}>{d.booking.booking_number} · Pickup {dfmt(String(d.booking.pickup_date).slice(0, 10))} · Return {dfmt(String(d.booking.expected_return_date).slice(0, 10))}</AppText> : null}
							</View>

							{items.map((it, n) => {
								const editable = live && it.garment_id !== null && rateLines.has(it.id);
								const g = localGarment(it.garment_id);
								const det = detailOf(it.id);
								const info = [det?.category, det?.size, det?.color, det?.brand].filter(Boolean).join(" / ");
								const rate = editable ? rateOf(it.garment_id, it.unit_price) : it.unit_price;
								const gid = g?.id;
									const isAcc = live && it.garment_id !== null && lines.has(it.garment_id) && !rateLines.has(it.id) && !!accessoryOf(it);
								return (
									<View key={it.id} style={card}>
										<View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
											{g ? <GarmentThumb image={g.shown} hex={g.hex} size={48} /> : null}
											<View style={{ flex: 1 }}>
												<AppText weight="semibold">{n + 1}. {it.description}</AppText>
												{info ? <AppText size="sm" color="muted">{info}</AppText> : null}
												{it.quantity > 1 ? <AppText size="sm" color="muted">Qty {it.quantity}</AppText> : null}
											</View>
											{editable ? (
												<View style={{ width: 110 }}>
													<View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: low(it.garment_id) ? colors.danger : colors.border, borderRadius: 10, paddingHorizontal: 10 }}>
														<AppText color="muted">₹</AppText>
														<TextInput value={rents[it.garment_id] ?? String(it.unit_price)} keyboardType="decimal-pad" accessibilityLabel={"Rate of " + it.description}
															onChangeText={(v) => { setRents((p) => ({ ...p, [it.garment_id]: v.replace(/[^\d.]/g, "") })); setErr(""); }}
															style={{ flex: 1, color: colors.text, paddingVertical: 8, paddingLeft: 4, textAlign: "right" }} />
													</View>
												</View>
											) : <AppText weight="bold">{money(it.unit_price)}</AppText>}
											{isAcc ? (
												<Pressable onPress={() => removeAccessory(it)} accessibilityRole="button" accessibilityLabel={"Remove " + it.description} hitSlop={8}
													style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.danger, alignItems: "center", justifyContent: "center" }}>
													<AppText size="sm" weight="bold" color="danger">✕</AppText>
												</Pressable>
											) : null}
										</View>
										{editable ? <AppText size="sm" color={low(it.garment_id) ? "danger" : "muted"}>{low(it.garment_id) ? "Cannot be lower than " : "Booked price "}{money(lines.get(it.garment_id).min_rent_price)}</AppText> : null}
										{editable && gid ? (
											<View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
												<Button label="Edit accessory" size="sm" variant="ghost" flex={1} onPress={() => setOp({ kind: "acc", gid })} />
												<Button label="Exchange" size="sm" variant="ghost" flex={1} onPress={() => setOp({ kind: "swap", gid })} />
												<Button label="Remove" size="sm" variant="danger" flex={1} onPress={() => setOp({ kind: "remove", gid })} />
											</View>
										) : null}
										<View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
											<AppText size="sm" color="muted">Amount  </AppText>
											<AppText size="sm" weight="bold">{money(round2(rate * it.quantity))}</AppText>
										</View>
									</View>
								);
							})}

							{drafts.map((x, n) => {
								const g = draftG(x.gid);
								return (
									<View key={x.gid} style={card}>
										<View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
											<GarmentThumb image={g.shown} hex={g.hex} size={48} />
											<View style={{ flex: 1 }}>
												<AppText weight="semibold">{items.length + n + 1}. {g.name} ({g.bc})</AppText>
												<AppText size="sm" color="muted">{[g.cat, g.size, g.color, g.brand].filter(Boolean).join(" / ")}</AppText>
											</View>
											<View style={{ width: 110, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: draftLow(x) ? colors.danger : colors.border, borderRadius: 10, paddingHorizontal: 10 }}>
												<AppText color="muted">₹</AppText>
												<TextInput value={x.rent} keyboardType="decimal-pad" accessibilityLabel={"Rate of " + g.name}
													onChangeText={(v) => setDrafts((p) => p.map((y) => (y.gid === x.gid ? { ...y, rent: v.replace(/[^\d.]/g, "") } : y)))}
													style={{ flex: 1, color: colors.text, paddingVertical: 8, paddingLeft: 4, textAlign: "right" }} />
											</View>
										</View>
										<AppText size="sm" color={draftLow(x) ? "danger" : "muted"}>{draftLow(x) ? "Cannot be lower than " : "Garment price "}{money(g.rent)}</AppText>
										{g.acc.length ? <AccessoryStepper garment={g} value={x.acc} max={(id) => (stock[id] == null ? Infinity : stock[id])} onChange={(acc) => setDrafts((p) => p.map((y) => (y.gid === x.gid ? { ...y, acc } : y)))} /> : null}
										<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
											<Button label="Remove" size="sm" variant="danger" onPress={() => setDrafts((p) => p.filter((y) => y.gid !== x.gid))} />
											<View style={{ flexDirection: "row" }}><AppText size="sm" color="muted">Amount  </AppText><AppText size="sm" weight="bold">{money(round2((Number(x.rent) || 0) + draftAcc(x)))}</AppText></View>
										</View>
									</View>
								);
							})}
							{live ? <Button label="Add garment" icon="plus" variant="ghost" onPress={() => setAdding(true)} /> : null}

							<View style={card}>
								<AppText size="sm" color="muted">PAYMENT DETAILS</AppText>
								{(d.payments ?? []).length === 0 ? <AppText size="sm">No payments yet</AppText> : null}
								{(d.payments ?? []).map((p: any) => row(`${dfmt(String(p.paid_at ?? "").slice(0, 10))} ${cap(String(p.mode ?? ""))} ${cap(String(p.payment_type ?? ""))}${p.direction === "out" ? " (refund)" : ""}${p.reference ? " Ref " + p.reference : ""}`, money(p.amount)))}
							</View>

							{t ? (
								<View style={card}>
									{row("Subtotal", money(t.sub))}
									{t.disc > 0 ? row("Discount", "-" + money(t.disc)) : null}
									{pending > 0 ? row("Discount requested (awaiting approval, not applied)", money(pending)) : null}
									{Number(d.tax_percent) > 0 ? <>
										{row("Taxable value", money(t.taxable))}
										{row(`CGST (${(d.tax_percent / 2).toFixed(2)}%)`, money(Math.round(t.tax * 50) / 100))}
										{row(`SGST (${(d.tax_percent / 2).toFixed(2)}%)`, money(round2(t.tax - Math.round(t.tax * 50) / 100)))}
									</> : null}
									{Number(d.late_fee_amount) > 0 ? row("Late fee", money(d.late_fee_amount)) : null}
									{Number(d.damage_amount) > 0 ? row("Damage", money(d.damage_amount)) : null}
									{row("TOTAL", money(t.total), { bold: true })}
									{fullyPaid ? row("Paid amount", money(d.paid_amount)) : <>
										{row("Advance paid", money(advance))}
										{row("Amount due at pickup", money(Math.max(0, round2(t.total - advance))))}
										{row("Total paid", money(d.paid_amount))}
									</>}
									{row("Balance", money(t.balance), { bold: true, color: t.balance > 0 ? "danger" : "muted" })}
								</View>
							) : null}

							{live && (changed.length || draftsChanged) ? <TextField label="Reason for the change in rent" req multiline value={reason} onChange={(v) => { setReason(v); setErr(""); }} placeholder="Required when a rent is changed" error={showErr && !reason.trim() ? "Enter the reason for changing the amount" : undefined} /> : null}
							{live ? <TextField label="Notes" multiline value={notes} onChange={setNotes} /> : null}
							{err ? <AppText size="sm" color="danger" accessibilityRole="alert">{err}</AppText> : null}
						</>
					)}
				</ScrollView>

				<View style={{ flexDirection: "row", gap: 10, padding: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.border }}>
					<Button label={changed.length || drafts.length || notesChanged ? "Cancel" : "Done"} variant="ghost" flex={1} onPress={onClose} />
					<Button label="Save invoice" flex={1} loading={saving} disabled={!live || anyLow || (!changed.length && !drafts.length && !notesChanged)} onPress={() => void save()} />
				</View>
				<AddGarmentsSheet booking={b} visible={adding} onInvoice={items.map((it) => String(it.garment_id)).map((n) => garments.find((g) => String(numId(g.id)) === n)?.id ?? n)} chosen={drafts.map((x) => x.gid)} onClose={() => setAdding(false)}
					onAdd={(gid) => setDrafts((p) => (p.some((x) => x.gid === gid) ? p : [...p, { gid, rent: String(draftG(gid).rent), acc: [] }]))} onRemove={(gid) => setDrafts((p) => p.filter((x) => x.gid !== gid))} />
				<ItemOpSheets booking={b} op={op} onClose={() => setOp(null)} onChanged={() => void changedItems()} />
				<Toast placement="top" />
			</KeyboardAvoidingView>
		</Modal>
	);
}
