import { cleanPin, pinError } from "@/common/utils/pincode";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { StatStrip } from "@/common/components/ui/Pipeline";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { CustomerFormSheet } from "@/modules/customers/components/CustomerFormSheet";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Card } from "@/common/components/ui/Card";
import { Banner, Progress, Stepper } from "@/common/components/ui/Feedback";
import { BankField } from "@/common/components/ui/BankField";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { KvList } from "@/common/components/ui/Kv";
import { ID_RULES, PAY_MODES } from "@/common/config/appConfig";
import { Row, PickRow } from "@/common/components/ui/Rows";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { Segmented } from "@/common/components/ui/Chips";
import { SwipePanel } from "@/common/components/ui/SwipePanel";
import { Sheet } from "@/common/components/ui/Sheet";
import { useAllBookings, useBooking, useBranch, useCan, useCfg, useCustomers, useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { dfmt, dshort, money, tfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { sendInvoiceOnWhatsApp } from "@/modules/invoices/utils/whatsappInvoice";
import { InvoiceViewer } from "../components/InvoiceViewer";
import { NextStepNote } from "../components/NextStepNote";
import { BookingItemsEditor } from "../components/BookingItemsEditor";
import { AlterationFormSheet, type AlterationTarget } from "@/modules/alterations/components/AlterationFormSheet";
import { alterationUpdateOnServer, bookingEditOnServer } from "@/common/api/writes";
import { cancelBooking } from "../store/bookingThunks";
import { accGroups, altEntries, altOverdue, balOf, baseRent, depositActive, effStatus, garmentFree, invTotal, itemRent, paidOf, rentalOf, stepsOf } from "../utils/bookingMath";

type Sheets = "" | "actions" | "edit" | "cancel" | "invoice";

// "2026-11-23 11:05" -> "23 Nov 2026, 11:05"
const stamp = (s: string) => {
	const [d, t] = s.split(" ");
	return dfmt(d) + (t ? ", " + t : "");
};


export default function BookingDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const branch = useBranch();
	const branches = useAppSelector((s) => s.branches.branches);
	const garments = useGarments();
	const customers = useCustomers();
	const b = useBooking(id);
	const staff = useSalesStaff(undefined, b?.branch);
	const [tab, setTab] = useState("garments");
	const [sheet, setSheet] = useState<Sheets>("");
	const [waBusy, setWaBusy] = useState(false);
	const [edit, setEdit] = useState({ pickup: "", ptime: "", ret: "", staff: "", notes: "", deposit: "", reason: "", name: "", phone: "", email: "", address: "", city: "", pincode: "", idType: "", idNo: "" });
	const [editCust, setEditCust] = useState(false);
	const [tailorFor, setTailorFor] = useState("");
	// An alteration being edited, or "new" for one added to this booking.
	const [altForm, setAltForm] = useState<AlterationTarget | null>(null);
	const [addAltFor, setAddAltFor] = useState<string | null>(null);
	const [tailor, setTailor] = useState("");
	const can = useCan();
	const allBookings = useAllBookings();
	const tailors = useSalesStaff("Tailor", b?.branch);
	const [cReason, setCReason] = useState("");
	const [refund, setRefund] = useState({ mode: "cash", bank: "" });
	const requests = useAppSelector((s) => s.discounts.requests);
	const branchName = useAppSelector((s) => s.branches.branches.find((x) => x.id === b?.branch)?.name ?? branch.name);

	if (!b) return <Screen title="Booking"><AppText color="muted">Booking not found.</AppText></Screen>;
	const c = customers.find((x) => x.id === b.cust)!;
	const sendWa = async () => {
		if (waBusy || !c) return;
		setWaBusy(true);
		try {
			await sendInvoiceOnWhatsApp(b, c);
		} catch (e) {
			toast(e instanceof Error && e.message ? e.message : "Could not send the invoice");
		} finally {
			setWaBusy(false);
		}
	};
	const st = stepsOf(b, garments);
	const inv = st.inv;
	const tot = invTotal(b);
	const paid = paidOf(b);
	const bal = balOf(b);
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const close = () => setSheet("");
	const mayChange = can("Booking", "change");
	const canEdit = mayChange && (b.status === "booked" || b.status === "ready_to_deliver" || b.status === "delivered");
	const canCancel = mayChange && (b.status === "booked" || b.status === "ready_to_deliver");
	const editItems = b.status === "booked" || b.status === "ready_to_deliver";
	const depCollected = b.deposit?.collected ?? 0;
	const refundDue = depCollected > 0 && b.deposit?.status !== "refunded";
	const accTotal = b.items.filter((i) => i.status !== "removed").reduce((s, i) => s + i.acc.reduce((a, id) => a + (gOf(i.gid).acc.find((x) => x.id === id)?.price ?? 0), 0), 0);
	const lateDays = inv?.lateDays ?? 0;
	const live = b.items.filter((it) => it.status !== "removed");

	const openEdit = () => {
		setEdit({ pickup: b.pickup, ptime: b.ptime, ret: b.ret, staff: b.staff, notes: b.notes, deposit: String(b.deposit?.required ?? 0), reason: "", name: c.name, phone: c.phone, email: c.email, address: c.address, city: c.city, pincode: c.pincode ?? "", idType: c.idType, idNo: c.idNo });
		setSheet("edit");
	};

	const saveEdit = () => {
		if (!edit.name.trim()) return toast("Enter the customer name");
		if (!/^\d{10}$/.test(edit.phone)) return toast("Enter a 10-digit phone number");
		if (customers.some((x) => x.id !== c.id && x.type === c.type && x.phone === edit.phone)) return toast("Another customer already has this phone number");
		if (!edit.address.trim()) return toast("Enter the customer address");
		if (pinError(edit.pincode)) return toast(pinError(edit.pincode));
		if (edit.email.trim() && !/^\S+@\S+\.\S+$/.test(edit.email.trim())) return toast("Enter a valid email");
		if (edit.idNo && !edit.idType) return toast("Select the ID proof type");
		if (edit.idType && !edit.idNo.trim() && (c.idType || c.idNo)) return toast("Enter the ID proof number");
		if (edit.idType && edit.idNo && !ID_RULES[edit.idType].re.test(edit.idNo)) return toast(edit.idType + ": " + ID_RULES[edit.idType].hint);
		if (edit.ret < edit.pickup) return toast("Return date must be on or after the pickup date");
		// New days have to suit every garment on the booking: none of them may be held by another booking then.
		if (edit.pickup !== b.pickup || edit.ret !== b.ret) {
			const clash = live.map((it) => gOf(it.gid)).find((g) => !garmentFree(g.id, edit.pickup, edit.ret, allBookings, cfg.bufferDays, b.id));
			if (clash) return toast(clash.name + " is already booked for these dates");
		}
		const dep = Number(edit.deposit) || 0;
		if (depositActive(b, branches) && b.deposit && b.status !== "delivered" && dep < depCollected) return toast("The deposit cannot be less than the " + money(depCollected) + " already collected");
		const changed = edit.pickup !== b.pickup || edit.ret !== b.ret || edit.staff !== b.staff || (b.deposit && b.status !== "delivered" ? dep !== b.deposit.required : false);
		if (changed && !edit.reason.trim()) return toast("Enter the reason for the change");
		void bookingEditOnServer(b.id, {
			pickup: edit.pickup, ret: edit.ret, staff: edit.staff, notes: edit.notes, reason: edit.reason.trim(),
			deposit: b.deposit && b.status !== "delivered" ? dep : undefined,
			customer: { name: edit.name.trim(), phone: edit.phone, email: edit.email.trim(), address: edit.address.trim(), city: edit.city.trim(), pincode: edit.pincode.trim(), idType: edit.idType, idNo: edit.idNo.trim() }
		}).then((r) => { if (r !== undefined) close(); });
	};

	const row = (key: string | number, last: boolean, children: React.ReactNode) => (
		<View key={key} style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, gap: 2 }}>{children}</View>
	);
	const empty = (t: string) => <AppText key="n" color="muted">{t}</AppText>;
	const alts = altEntries(b);
	const noAltItems = editItems && can("Alteration", "change") ? live.filter((it) => !it.deliveredAt && !alts.some((x) => x.it.gid === it.gid)) : [];
	const recorded = (k: "pickup" | "return") => b.handovers.some((h) => h.kind === k);
	const movedAt = (k: "pickup" | "return") => live.map((i) => (k === "pickup" ? i.deliveredAt : i.returnedAt)).filter(Boolean) as string[];
	const moves = [
		...b.handovers.map((h) => ({ kind: h.kind as string, name: h.name, phone: h.phone, self: h.self, idOk: h.idOk, staff: h.staff, notes: h.notes, note: "" })),
		// Garments that went out or came back with no handover recorded: say so, and that the person was not recorded.
		...(["pickup", "return"] as const).filter((k) => !recorded(k) && movedAt(k).length).map((k) => ({ kind: k as string, name: "", phone: "", self: true, idOk: false, staff: "", notes: "", note: movedAt(k).length + (movedAt(k).length === 1 ? " garment " : " garments ") + (k === "pickup" ? "delivered" : "received back") + " on " + dfmt(movedAt(k)[0]) + ". The person who " + (k === "pickup" ? "took" : "returned") + " the garments was not recorded." }))
	];

	const tabs: [string, string, number][] = [
		["garments", "Garments", live.length],
		["alterations", "Alterations", alts.length],
		["handover", "Pickup & Delivery", new Set(moves.map((m) => m.kind)).size],
		["damages", "Damages", b.damages.length]
	];

	const tabBody = {
		garments: b.items.map((it, i) => {
			const g = gOf(it.gid);
			const removed = it.status === "removed";
			const accSum = it.acc.reduce((t, a) => t + (g.acc.find((x) => x.id === a)?.price ?? 0), 0);
			return (
				<View key={it.gid} style={{ flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: i === b.items.length - 1 ? 0 : 1, borderBottomColor: colors.border, opacity: removed ? 0.5 : 1 }}>
					<GarmentThumb image={g.shown} hex={g.hex} size={56} />
					<Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })}>
						<AppText weight="bold" numberOfLines={2}>{g.name}</AppText>
						<AppText size="sm" color="muted">{[g.cat, g.size ? "Size " + g.size : "", g.color].filter(Boolean).join(" · ")}</AppText>
						<AppText size="sm" color="muted" mono>{g.bc}</AppText>
						{it.acc.length ? <AppText size="sm" color="muted">+ {accGroups(g, it.acc).map((a) => a.name + (a.qty > 1 ? " ×" + a.qty : "") + " " + money(a.price * a.qty)).join(", ")}</AppText> : null}
						{it.alt ? <AppText size="sm" color="muted">Alteration: {it.alt.loc} ({titleCase(it.alt.status)})</AppText> : null}
						{it.price && it.price !== g.rent ? <AppText size="sm" color="muted">Garment price {money(g.rent)}</AppText> : null}
					</Pressable>
					<View style={{ alignItems: "flex-end", gap: 2 }}>
						<AppText weight="bold">{money(itemRent(it, g))}</AppText>
						<AppText size="sm" color="muted">Rent {money(baseRent(it, g))}{accSum ? " + " + money(accSum) : ""}</AppText>
						{removed ? <Pill label="Removed" color="muted" /> : it.returnedAt ? <Pill label="Returned" color="success" /> : it.deliveredAt ? <Pill label="Delivered" color="warning" /> : <Badge status={b.status} />}
					</View>
				</View>
			);
		}),
		alterations: [...alts.map(({ it, alt, i: n }, i) => row(it.gid + n, i === alts.length - 1, (
				<>
					<Row between><AppText weight="bold" numberOfLines={1} style={{ flex: 1 }}>{gOf(it.gid).name}</AppText><Badge status={alt.status} /></Row>
					<AppText size="sm" color="muted">{alt.loc}{alt.req ? " · " + alt.req : ""}</AppText>
					{alt.desc ? <AppText size="sm" color="muted">{alt.desc}</AppText> : null}
					<Row between>
						<AppText size="sm" color={altOverdue(alt) ? "danger" : "muted"} style={{ flex: 1 }}>{alt.tailor || "No tailor"} · due {dfmt(alt.due)}{altOverdue(alt) ? " (Overdue)" : ""}</AppText>
						{alt.status !== "completed" && can("Alteration", "change") ? <Button label="Change tailor" size="sm" variant="ghost" onPress={() => { setTailorFor(it.gid + ":" + n); setTailor(alt.tailor); }} /> : null}
					</Row>
					<Row>
						<Button label="Open" size="sm" variant="ghost" flex={1} onPress={() => router.push({ pathname: "/alteration/[id]", params: { id: b.id + ":" + it.gid } })} />
						{alt.status !== "completed" && can("Alteration", "change") ? <Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => setAltForm({ bid: b.id, gid: it.gid, index: n })} /> : null}
					</Row>
					{/* Under the last alteration of every product, so each product has its own button. */}
					{alts[i + 1]?.it.gid !== it.gid && editItems && !it.deliveredAt && can("Alteration", "change") ? <Button label="Add alteration" icon="plus" variant="ghost" size="sm" onPress={() => setAddAltFor(it.gid)} /> : null}
				</>
			))),
			// Every eligible product with no alteration yet gets its own Add button, so a booking with none can still get its first one.
			...noAltItems.map((it, k) => row("add" + it.gid, k === noAltItems.length - 1, (
				<>
					<AppText weight="bold" numberOfLines={1}>{gOf(it.gid).name}</AppText>
					<AppText size="sm" color="muted">No alteration on this product.</AppText>
					<Button label="Add alteration" icon="plus" variant="ghost" size="sm" onPress={() => setAddAltFor(it.gid)} />
				</>
			))),
			...(alts.length || noAltItems.length ? [] : [empty("No alterations on this booking.")])],
		// (each product has its own "Add alteration" button under its last alteration, above)
		handover: moves.length
			? moves.map((h, i) => row(i, i === moves.length - 1, (
				<>
					<AppText weight="bold">{titleCase(h.kind)}</AppText>
					{h.note ? <AppText size="sm" color="muted">{h.note}</AppText> : (
						<>
							<AppText size="sm">{h.name}{h.phone ? " (" + h.phone + ")" : ""} - {h.self ? "the customer" : "a representative"}, ID {h.idOk ? "checked" : "not checked"}</AppText>
							{h.notes ? <AppText size="sm" color="muted">{h.notes}</AppText> : null}
							<AppText size="sm" color="muted">Confirmed by {h.staff || "staff"}</AppText>
						</>
					)}
				</>
			)))
			: [empty("Nothing handed over yet.")],
		damages: b.damages.length
			? b.damages.map((d, i) => row(i, i === b.damages.length - 1, (
				<>
					<Row between><AppText weight="bold" style={{ flex: 1 }}>{gOf(d.gid).name} <AppText size="sm" color="muted" mono>{gOf(d.gid).bc}</AppText></AppText><AppText weight="bold">{money(d.repair + d.replace)}</AppText></Row>
					<AppText size="sm">{d.desc || "-"}</AppText>
					{d.missing ? <AppText size="sm" color="muted">Missing: {d.missing}</AppText> : null}
					{d.replace ? <AppText size="sm" color="muted">Repair {money(d.repair)} + replacement {money(d.replace)}</AppText> : null}
				</>
			)))
			: [empty("No damage recorded.")]
	}[tab];

	const rentOnly = rentalOf(b, garments) - accTotal;
	const pendingDisc = inv ? requests.filter((r) => r.invoice === inv.no && r.status === "pending").reduce((x, r) => x + r.amount, 0) : 0;
	const full = !!inv && tot > 0 && bal <= 0;
	const advanceMode = !!inv && !full && paid <= inv.advance && (b.status === "booked" || b.status === "ready_to_deliver");
	const pct = full ? 100 : advanceMode ? (inv!.advance > 0 ? Math.min(100, Math.round((paid / inv!.advance) * 100)) : 0) : tot > 0 ? Math.min(100, Math.round((paid / tot) * 100)) : 0;
	const events = b.history.map((h, i) => ({ k: i, text: h[0], at: h[1], who: h[2] })).reverse();
	const depLabel = b.deposit && (b.deposit.collected > 0 || b.deposit.status !== "collected") ? (b.deposit.status === "settled" ? "Settled" : b.deposit.status === "refunded" ? "Refunded" : "Held") : "Not collected";

	return (
		<>
			<Screen
				title={b.id}
				right={canEdit ? <HeaderAction icon="dots" label="Booking actions" onPress={() => setSheet("actions")} /> : undefined}
			>
				<Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 }}>
					<Avatar name={c.name} size={48} />
					<View style={{ flex: 1, minWidth: 0 }}>
						<AppText size="xl" weight="semibold" numberOfLines={1}>{c.name}</AppText>
						<AppText size="sm" color="muted" numberOfLines={1}>{b.id} · {c.phone}</AppText>
					</View>
					<Icon name="chevron" size={16} color={colors.muted} />
				</Pressable>
				{mayChange ? <View style={{ marginTop: 10 }}><Button label="Edit customer" icon="edit" variant="ghost" size="sm" onPress={() => setEditCust(true)} /></View> : null}
				<View style={{ marginTop: 14 }}>
					<StatStrip items={[
						{ label: "Balance", value: bal > 0 ? money(bal) : "Settled", color: bal > 0 ? "danger" : undefined },
						{ label: "Pickup", value: dshort(b.pickup) },
						{ label: "Return", value: dshort(b.ret), color: effStatus(b, cfg) === "overdue" ? "danger" : undefined }
					]} />
				</View>
				<Card>
					<Stepper steps={st.steps} current={st.cur} />
					<View style={{ marginTop: spacing.s4 }}><NextStepNote booking={b} /></View>
				</Card>

				<Card collapsible title="Booking details" actions={<Badge status={effStatus(b, cfg)} />}>
					<KvList rows={[
						["Customer", (
							<Pressable key="c" onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })}>
								<AppText weight="semibold" align="right" style={{ color: colors.accent }}>{c.name}</AppText>
								<AppText size="sm" color="muted" align="right" mono>{c.phone}</AppText>
							</Pressable>
						)],
						["Branch", branchName],
						["Booked on", dfmt(b.booked)],
						["Pickup", dfmt(b.pickup) + (b.ptime ? ", " + tfmt(b.ptime) : "")],
						["Expected return", dfmt(b.ret)],
						["Actual return", dfmt(b.actual)],
						["Sales person", b.staff || "-"],
						["Handled by", b.handledBy || "-"],
						["Notes", b.notes || "-"]
					]} />
				</Card>

				<Card>
					<Segmented boxy solid value={tab} onChange={setTab} options={tabs.map(([k, l, n]) => [k, l, n])} />
					<SwipePanel keys={tabs.map((t) => t[0])} value={tab} onChange={setTab}>{tabBody}</SwipePanel>
				</Card>

				<Card collapsible title="Payment">
					<KvList rows={[
						["Rental", money(rentOnly)],
						["Accessories", money(accTotal)],
						...(inv?.lateFee ? [[lateDays ? `Late fee (${lateDays} day${lateDays > 1 ? "s" : ""})` : "Late fee", money(inv.lateFee)] as [string, string]] : []),
						["Rental total (before tax)", money(rentalOf(b, garments) + (inv?.lateFee ?? 0)), true]
					]} />

					<View style={{ marginTop: spacing.s2, paddingTop: spacing.s4, borderTopWidth: 1, borderTopColor: colors.border }}>
						<Row between>
							<AppText weight="bold">Invoice</AppText>
							{inv ? <Badge status={inv.status} /> : null}
						</Row>
						{inv ? (
							<>
								<AppText size="sm" color="muted" mono style={{ marginTop: 2 }}>{inv.no} - {dfmt(inv.date)}</AppText>
								<View style={{ marginTop: 4 }}>
									<KvList rows={[
										["Invoice subtotal", money(inv.sub)],
										...(inv.discount ? [["Discount", "- " + money(inv.discount)] as [string, string]] : []),
										...(pendingDisc ? [["Discount requested, waiting for manager approval (not applied yet)", money(pendingDisc)] as [string, string]] : []),
										...(cfg.tax ? [[`Tax (${cfg.tax}%)`, money(inv.tax)] as [string, string]] : []),
										...(inv.lateFee ? [["Late fee", money(inv.lateFee)] as [string, string]] : []),
										...(inv.damage ? [["Damage charges", money(inv.damage)] as [string, string]] : []),
										["Invoice total", money(tot), true]
									]} />
								</View>
								<View style={{ marginTop: spacing.s3 }}><Progress pct={pct} /></View>
								<Row between>
									<AppText size="sm" color="muted">{advanceMode ? "Advance " + money(paid) + " of " + money(inv.advance) : "Paid " + money(paid) + " of " + money(tot)}</AppText>
									<AppText size="sm" weight="bold" color={bal <= 0 ? "success" : "danger"}>{full ? "Full Amount Paid" : "Balance " + money(bal)}</AppText>
								</Row>
								{inv.payments.length ? (
									<View style={{ marginTop: spacing.s3 }}>
										<AppText size="sm" weight="bold" color="muted">Payments</AppText>
										<KvList rows={inv.payments.map((x) => [dfmt(x.date) + " · " + titleCase(x.mode) + (x.ref ? " · " + x.ref : ""), money(x.amt)] as [string, string])} />
									</View>
								) : null}
								<View style={{ flexDirection: "row", gap: 8, marginTop: spacing.s4 }}>
									<Button label="View invoice" icon="receipt" variant="ghost" size="sm" flex={1} onPress={() => setSheet("invoice")} />
									<Button label="Send on WhatsApp" icon="chat" variant="ghost" size="sm" flex={1} disabled={waBusy} onPress={sendWa} />
								</View>
							</>
						) : (
							<AppText color="muted" style={{ marginTop: spacing.s2 }}>{b.status === "cancelled" ? "No invoice was raised." : "Nothing billed yet. The full " + money(rentalOf(b, garments)) + " will be on the invoice."}</AppText>
						)}
					</View>

					{depositActive(b, branches) ? (
						<View style={{ marginTop: spacing.s4, paddingTop: spacing.s4, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Row between>
								<AppText weight="bold">Security deposit</AppText>
								<Pill label={depLabel} color={depLabel === "Held" ? "warning" : depLabel === "Not collected" ? "muted" : "success"} />
							</Row>
							<View style={{ marginTop: 4 }}>
								<KvList rows={[["Required", money(b.deposit?.required ?? 0)], ["Collected", b.deposit ? money(b.deposit.collected) : "-"]]} />
							</View>
						</View>
					) : null}
				</Card>

				<Card collapsible title="Timeline">
					<View>
						{events.map((h, i) => (
							<View key={h.k} style={{ flexDirection: "row", gap: 12 }}>
								<View style={{ width: 10, alignItems: "center" }}>
									<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, marginTop: 5 }} />
									{i < events.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: colors.border, marginTop: 2 }} /> : null}
								</View>
								<View style={{ flex: 1, paddingBottom: i < events.length - 1 ? 16 : 0 }}>
									<AppText size="md">{h.text}</AppText>
									<AppText size="xs" color="muted">{h.who ? h.who + " - " : ""}{stamp(h.at)}</AppText>
								</View>
							</View>
						))}
					</View>
				</Card>
			</Screen>

			<CustomerFormSheet visible={editCust} customer={c} onClose={() => setEditCust(false)} />

			<Sheet visible={sheet === "actions"} title="Booking actions" onClose={close}>
				{canEdit ? <PickRow title="Edit booking" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={openEdit} /> : null}
				{canCancel ? <PickRow title="Cancel booking" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => setSheet("cancel")} /> : null}
			</Sheet>

			<Sheet footer={
					<>
						<Button label="Save changes" block onPress={saveEdit} />
					</>
				} visible={sheet === "edit"} title="Edit booking" onClose={close}>
				<AppText weight="bold">Customer</AppText>
				<TextField label="Name" req value={edit.name} onChange={(v) => setEdit((e) => ({ ...e, name: v }))} />
				<TextField label="Phone" req keyboard="number-pad" value={edit.phone} onChange={(v) => setEdit((e) => ({ ...e, phone: v.replace(/\D/g, "").slice(0, 10) }))} />
				<TextField label="Email" keyboard="email-address" value={edit.email} onChange={(v) => setEdit((e) => ({ ...e, email: v }))} />
				<TextField label="Address" req multiline value={edit.address} onChange={(v) => setEdit((e) => ({ ...e, address: v }))} />
				<TextField label="City" value={edit.city} onChange={(v) => setEdit((e) => ({ ...e, city: v }))} />
				<TextField label="PIN code" req keyboard="number-pad" maxLength={6} placeholder="6-digit PIN code" value={edit.pincode} onChange={(v) => setEdit((e) => ({ ...e, pincode: cleanPin(v) }))} />
				<SelectField label="ID proof type" value={edit.idType} onChange={(v) => setEdit((e) => ({ ...e, idType: v, idNo: "" }))} options={Object.keys(ID_RULES).map((k) => [k, k === "Other" ? "Other (add your own)" : k])} placeholder="Select ID proof type" />
				<TextField label="ID proof number" value={edit.idNo} disabled={!edit.idType} placeholder={edit.idType ? ID_RULES[edit.idType].ph : ""} maxLength={edit.idType ? ID_RULES[edit.idType].len : 20} autoCapitalize="characters" hint={edit.idType ? ID_RULES[edit.idType].hint : "Select the ID proof type first"} onChange={(v) => setEdit((e) => { const r = e.idType ? ID_RULES[e.idType] : null; return { ...e, idNo: r ? (r.digits ? v.replace(/\D/g, "") : v.toUpperCase()).slice(0, r.len) : v }; })} />
				<AppText weight="bold">Booking</AppText>
				{b.status !== "delivered" ? (
					<DateField label="Pickup date" value={edit.pickup} onChange={(v) => setEdit((e) => ({ ...e, pickup: v, ret: !e.ret || e.ret <= e.pickup || e.ret < v ? v : e.ret }))} />
				) : null}
				<DateField label="Expected return" min={edit.pickup} value={edit.ret} onChange={(v) => setEdit((e) => ({ ...e, ret: v }))} />
				<SelectField label="Sales person" value={edit.staff} onChange={(v) => setEdit((e) => ({ ...e, staff: v }))} options={staff.map((s) => [s.name, s.name])} />
				{depositActive(b, branches) && b.deposit ? (
					b.status === "delivered"
						? <AppText color="muted">Security deposit {money(b.deposit.required)} is locked after handover.</AppText>
						: <TextField label={"Security deposit (₹), at least " + money(depCollected)} keyboard="decimal-pad" value={edit.deposit} onChange={(v) => setEdit((e) => ({ ...e, deposit: v.replace(/[^\d.]/g, "") }))} />
				) : null}
				<TextField label="Notes" multiline value={edit.notes} onChange={(v) => setEdit((e) => ({ ...e, notes: v }))} />
				<TextField label="Reason for the change" multiline value={edit.reason} onChange={(v) => setEdit((e) => ({ ...e, reason: v }))} />
				{editItems ? <BookingItemsEditor booking={b} /> : null}
			</Sheet>

			<Sheet
				visible={sheet === "cancel"}
				title="Cancel booking"
				onClose={close}
				footer={<Button label="Cancel booking" variant="danger" block onPress={() => {
					if (!cReason.trim()) return toast("Enter the reason for cancelling");
					if (refundDue && refund.mode !== "cash" && !refund.bank) return toast("Choose the bank the deposit is refunded to");
					dispatch(cancelBooking(b.id, cReason.trim(), refundDue ? refund : undefined));
					close();
					toast("Booking cancelled");
				}} />}
			>
				<Banner color="warning" title="Before you cancel" text={"The rental advance is not refunded. Any collected security deposit is refunded in full" + (refundDue ? " (" + money(depCollected) + ")" : "") + ". The garments go back to stock. This cannot be undone."} />
				<TextField label="Reason" req multiline value={cReason} onChange={setCReason} />
				{refundDue ? (
					<>
						<SelectField label="Refund deposit by" value={refund.mode} onChange={(v) => setRefund((r) => ({ ...r, mode: v }))} options={PAY_MODES} />
						{refund.mode !== "cash" ? <BankField req value={refund.bank} onChange={(v) => setRefund((r) => ({ ...r, bank: v }))} /> : null}
					</>
				) : null}
			</Sheet>
			<Sheet
				visible={!!tailorFor}
				title="Change tailor"
				onClose={() => setTailorFor("")}
				footer={<Button label="Save tailor" block onPress={() => {
					if (!tailor) return toast("Select a tailor");
					const g0 = tailorFor.split(":")[0];
					const n0 = Number(tailorFor.split(":")[1] ?? 0);
					const it0 = b.items.find((i) => i.gid === g0);
					const cur = n0 === 0 ? it0?.alt : it0?.more?.[n0 - 1];
					if (!cur) return;
					setTailorFor("");
					void alterationUpdateOnServer(b.id, g0, n0, { loc: cur.loc, req: cur.req, desc: cur.desc, tailor, due: cur.due }, "Tailor changed");
				}} />}
			>
				<SelectField label="Tailor" req value={tailor} onChange={setTailor} options={tailors.map((s) => [s.name, s.name])} placeholder="Select tailor" />
			</Sheet>
			<InvoiceViewer booking={b} visible={sheet === "invoice"} onClose={close} />
			<AlterationFormSheet visible={altForm !== null || addAltFor !== null} target={altForm ?? undefined} bookingId={addAltFor ? b.id : undefined} garmentId={addAltFor ?? undefined} onClose={() => { setAltForm(null); setAddAltFor(null); }} />
		</>
	);
}

