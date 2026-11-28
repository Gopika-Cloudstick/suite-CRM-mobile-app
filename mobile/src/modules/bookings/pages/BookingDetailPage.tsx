import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Card } from "@/common/components/ui/Card";
import { Banner, Progress, Stepper } from "@/common/components/ui/Feedback";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { KvList } from "@/common/components/ui/Kv";
import { BANKS, PAY_MODES } from "@/common/config/appConfig";
import { Row, Swatch, PickRow } from "@/common/components/ui/Rows";
import { Segmented } from "@/common/components/ui/Chips";
import { SwipePanel } from "@/common/components/ui/SwipePanel";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBooking, useBranch, useCfg, useCustomers, useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { dfmt, money, tfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { InvoiceSheet } from "../components/InvoiceSheet";
import { NextStepNote } from "../components/NextStepNote";
import { BookingItemsEditor } from "../components/BookingItemsEditor";
import { updateCustomer } from "@/modules/customers/store/customerSlice";
import { bookingEdited } from "../store/bookingSlice";
import { cancelBooking } from "../store/bookingThunks";
import { altsOf, balOf, effStatus, invTotal, itemRent, paidOf, rentalOf, stepsOf } from "../utils/bookingMath";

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
	const garments = useGarments();
	const customers = useCustomers();
	const b = useBooking(id);
	const staff = useSalesStaff(undefined, b?.branch);
	const [tab, setTab] = useState("garments");
	const [sheet, setSheet] = useState<Sheets>("");
	const [edit, setEdit] = useState({ pickup: "", ptime: "", ret: "", staff: "", notes: "", deposit: "", reason: "", name: "", phone: "", email: "", address: "", city: "" });
	const [cReason, setCReason] = useState("");
	const [refund, setRefund] = useState({ mode: "cash", bank: "" });
	const requests = useAppSelector((s) => s.discounts.requests);
	const branchName = useAppSelector((s) => s.branches.branches.find((x) => x.id === b?.branch)?.name ?? branch.name);

	if (!b) return <Screen title="Booking"><AppText color="muted">Booking not found.</AppText></Screen>;
	const c = customers.find((x) => x.id === b.cust)!;
	const st = stepsOf(b, garments);
	const inv = st.inv;
	const tot = invTotal(b);
	const paid = paidOf(b);
	const bal = balOf(b);
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const close = () => setSheet("");
	const canEdit = b.status === "booked" || b.status === "ready_to_deliver" || b.status === "delivered";
	const canCancel = b.status === "booked" || b.status === "ready_to_deliver";
	const editItems = b.status === "booked" || b.status === "ready_to_deliver";
	const depCollected = b.deposit?.collected ?? 0;
	const refundDue = depCollected > 0 && b.deposit?.status !== "refunded";
	const accTotal = b.items.filter((i) => i.status !== "removed").reduce((s, i) => s + i.acc.reduce((a, id) => a + (gOf(i.gid).acc.find((x) => x.id === id)?.price ?? 0), 0), 0);
	const lateDays = inv && inv.lateFee && cfg.lateFee ? Math.round(inv.lateFee / cfg.lateFee) : 0;

	const openEdit = () => {
		setEdit({ pickup: b.pickup, ptime: b.ptime, ret: b.ret, staff: b.staff, notes: b.notes, deposit: String(b.deposit?.required ?? 0), reason: "", name: c.name, phone: c.phone, email: c.email, address: c.address, city: c.city });
		setSheet("edit");
	};

	const saveEdit = () => {
		if (!edit.name.trim()) return toast("Enter the customer name");
		if (!/^\d{10}$/.test(edit.phone)) return toast("Enter a 10-digit phone number");
		if (edit.ret < edit.pickup) return toast("Return date must be on or after the pickup date");
		const dep = Number(edit.deposit) || 0;
		if (cfg.deposit && b.deposit && b.status !== "delivered" && dep < depCollected) return toast("The deposit cannot be less than the " + money(depCollected) + " already collected");
		const changed = edit.pickup !== b.pickup || edit.ret !== b.ret || edit.staff !== b.staff || (b.deposit && b.status !== "delivered" ? dep !== b.deposit.required : false);
		if (changed && !edit.reason.trim()) return toast("Enter the reason for the change");
		dispatch(updateCustomer({ ...c, name: edit.name.trim(), phone: edit.phone, email: edit.email.trim(), address: edit.address.trim(), city: edit.city.trim() }));
		dispatch(bookingEdited({ id: b.id, pickup: edit.pickup, ptime: edit.ptime, ret: edit.ret, staff: edit.staff, notes: edit.notes, deposit: b.deposit && b.status !== "delivered" ? dep : undefined, reason: edit.reason.trim() || undefined, by: cfg.user }));
		close();
		toast("Booking updated");
	};

	const live = b.items.filter((it) => it.status !== "removed");
	const row = (key: string | number, last: boolean, children: React.ReactNode) => (
		<View key={key} style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, gap: 2 }}>{children}</View>
	);
	const empty = (t: string) => <AppText key="n" color="muted">{t}</AppText>;
	const alts = altsOf(b);
	const moves = [
		...b.handovers.map((h) => ({ kind: h.kind, name: h.name, self: h.self, idOk: h.idOk, staff: h.staff })),
	];

	const tabs: [string, string, number][] = [
		["garments", "Garments", live.length],
		["alterations", "Alterations", alts.length],
		["handover", "Handover", moves.length],
		["damages", "Damages", b.damages.length]
	];

	const tabBody = {
		garments: live.map((it, i) => {
			const g = gOf(it.gid);
			return (
				<View key={it.gid} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderBottomWidth: i === live.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
					<Swatch hex={g.hex} />
					<Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })}>
						<AppText weight="bold" numberOfLines={1}>{g.name}</AppText>
						<AppText size="sm" color="muted">{g.bc} · {g.size} · {g.color}</AppText>
						{it.acc.length ? <AppText size="sm" color="muted">+ {it.acc.map((a) => g.acc.find((x) => x.id === a)?.name).join(", ")}</AppText> : null}
					</Pressable>
					<View style={{ alignItems: "flex-end" }}>
						<AppText weight="bold">{money(itemRent(it, g))}</AppText>
						{it.returnedAt ? <AppText size="sm" color="muted">Returned</AppText> : it.deliveredAt ? <AppText size="sm" color="muted">Delivered</AppText> : null}
					</View>
				</View>
			);
		}),
		alterations: alts.length
			? alts.map((it, i) => row(it.gid, i === alts.length - 1, (
				<>
					<Row between><AppText weight="bold" numberOfLines={1} style={{ flex: 1 }}>{gOf(it.gid).name}</AppText><Badge status={it.alt!.status} /></Row>
					<AppText size="sm" color="muted">{it.alt!.loc} · {it.alt!.req}</AppText>
					<AppText size="sm" color="muted">{it.alt!.tailor} · due {dfmt(it.alt!.due)}</AppText>
				</>
			)))
			: [empty("No alterations on this booking.")],
		handover: moves.length
			? moves.map((h, i) => row(i, i === moves.length - 1, (
				<>
					<AppText weight="bold">{titleCase(h.kind)}</AppText>
					<AppText size="sm">{h.name}</AppText>
					<AppText size="sm" color="muted">{h.self ? "Customer" : "Other person"} · ID {h.idOk ? "checked" : "not checked"} · {h.staff}</AppText>
				</>
			)))
			: [empty("Nothing handed over yet.")],
		damages: b.damages.length
			? b.damages.map((d, i) => row(i, i === b.damages.length - 1, (
				<>
					<AppText weight="bold">{gOf(d.gid).name}</AppText>
					<AppText size="sm">{d.desc || d.missing || "Missing items"}</AppText>
					<AppText size="sm" color="muted">Repair {money(d.repair)}{d.replace ? " · Replacement " + money(d.replace) : ""}</AppText>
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
				<Card>
					<Stepper steps={st.steps} current={st.cur} />
					<View style={{ marginTop: spacing.s4 }}><NextStepNote booking={b} /></View>
				</Card>

				<Card title="Booking details" actions={<Badge status={effStatus(b, cfg)} />}>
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

				<Card title="Payment">
					<KvList rows={[
						["Rental", money(rentOnly)],
						["Accessories", money(accTotal)],
						["Rental total (before tax)", money(rentalOf(b, garments)), true]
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
										...(inv.lateFee ? [[lateDays ? `Late fee (${lateDays} day${lateDays > 1 ? "s" : ""})` : "Late fee", money(inv.lateFee)] as [string, string]] : []),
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
									<Button label="Send on WhatsApp" icon="chat" variant="ghost" size="sm" flex={1} onPress={() => toast("Invoice sent on WhatsApp")} />
								</View>
							</>
						) : (
							<AppText color="muted" style={{ marginTop: spacing.s2 }}>{b.status === "cancelled" ? "No invoice was raised." : "Nothing billed yet. The full " + money(rentalOf(b, garments)) + " will be on the invoice."}</AppText>
						)}
					</View>

					{cfg.deposit || b.deposit ? (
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

				<Card title="Timeline">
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
				<TextField label="Address" multiline value={edit.address} onChange={(v) => setEdit((e) => ({ ...e, address: v }))} />
				<TextField label="City" value={edit.city} onChange={(v) => setEdit((e) => ({ ...e, city: v }))} />
				<AppText weight="bold">Booking</AppText>
				{b.status !== "delivered" ? (
					<DateField label="Pickup date" value={edit.pickup} onChange={(v) => setEdit((e) => ({ ...e, pickup: v }))} />
				) : null}
				<DateField label="Expected return" min={edit.pickup} value={edit.ret} onChange={(v) => setEdit((e) => ({ ...e, ret: v }))} />
				<SelectField label="Sales person" value={edit.staff} onChange={(v) => setEdit((e) => ({ ...e, staff: v }))} options={staff.map((s) => [s.name, s.name])} />
				{cfg.deposit && b.deposit ? (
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
						{refund.mode !== "cash" ? <SelectField label="Bank" req value={refund.bank} onChange={(v) => setRefund((r) => ({ ...r, bank: v }))} options={BANKS.map((x) => [x, x])} placeholder="Select bank" /> : null}
					</>
				) : null}
			</Sheet>
			<InvoiceSheet booking={b} visible={sheet === "invoice"} onClose={close} />
		</>
	);
}

