import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card, Hero } from "@/common/components/ui/Card";
import { Progress, Stepper } from "@/common/components/ui/Feedback";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Kv, KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Row, Stack, Swatch, PickRow } from "@/common/components/ui/Rows";
import { Segmented } from "@/common/components/ui/Chips";
import { Sheet } from "@/common/components/ui/Sheet";
import { useBooking, useBranch, useCfg, useCustomers, useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, tfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { DiscountSheet } from "../components/DiscountSheet";
import { InvoiceSheet } from "../components/InvoiceSheet";
import { NextStepNote } from "../components/NextStepNote";
import { PaymentSheet } from "../components/PaymentSheet";
import { bookingEdited } from "../store/bookingSlice";
import { cancelBooking, markReady } from "../store/bookingThunks";
import { altsOf, balOf, effStatus, invTotal, itemRent, paidOf, rentalOf, stepsOf } from "../utils/bookingMath";

type Sheets = "" | "actions" | "edit" | "cancel" | "pay" | "invoice" | "discount";

export default function BookingDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const branch = useBranch();
	const garments = useGarments();
	const staff = useSalesStaff();
	const customers = useCustomers();
	const b = useBooking(id);
	const [tab, setTab] = useState("garments");
	const [sheet, setSheet] = useState<Sheets>("");
	const [edit, setEdit] = useState({ pickup: "", ptime: "", ret: "", staff: "", notes: "" });
	const branchName = useAppSelector((s) => s.branches.branches.find((x) => x.id === b?.branch)?.name ?? branch.name);

	if (!b) return <Screen title="Booking"><AppText color="muted">Booking not found.</AppText></Screen>;
	const c = customers.find((x) => x.id === b.cust)!;
	const st = stepsOf(b, garments);
	const inv = st.inv;
	const tot = invTotal(b);
	const paid = paidOf(b);
	const bal = balOf(b);
	const open = b.status !== "cancelled" && b.status !== "returned";
	const gOf = (gid: string) => garments.find((g) => g.id === gid)!;
	const close = () => setSheet("");
	const rental = () => router.push({ pathname: "/rental/[id]", params: { id: b.id } });
	const canEdit = b.status === "booked" || b.status === "ready_to_deliver" || b.status === "delivered";
	const canCancel = b.status === "booked" || b.status === "ready_to_deliver";

	const primary = b.status === "booked"
		? st.pend ? <Button label="View alterations" flex={1} onPress={() => router.push("/alterations")} /> : <Button label="Mark ready" flex={1} onPress={() => { const m = dispatch(markReady(b.id)); toast(m || `${b.id} is ready to deliver`); }} />
		: b.status === "ready_to_deliver" ? <Button label="Hand over" icon="hanger" flex={1} onPress={rental} />
		: <Button label="Receive return" flex={1} onPress={rental} />;

	const bar = open ? (
		<>
			{bal > 0 ? <Button label={`Collect ${money(bal)}`} variant="ghost" flex={1} onPress={() => setSheet("pay")} /> : null}
			{primary}
		</>
	) : undefined;

	const openEdit = () => {
		setEdit({ pickup: b.pickup, ptime: b.ptime, ret: b.ret, staff: b.staff, notes: b.notes });
		setSheet("edit");
	};

	const saveEdit = () => {
		if (edit.ret < edit.pickup) return toast("Return date must be on or after the pickup date");
		dispatch(bookingEdited({ id: b.id, ...edit, by: cfg.user }));
		close();
		toast("Booking updated");
	};

	const tabBody = {
		garments: b.items.map((it) => {
			const g = gOf(it.gid);
			return (
				<View key={it.gid} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
					<Swatch hex={g.hex} />
					<Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: "/garment/[id]", params: { id: g.id } })}>
						<AppText weight="bold" numberOfLines={1}>{g.name}</AppText>
						<AppText size="sm" color="muted">{g.bc} · {g.size} · {g.color}</AppText>
						{it.acc.length ? <AppText size="sm" color="muted">+ {it.acc.map((a) => g.acc.find((x) => x.id === a)?.name).join(", ")}</AppText> : null}
					</Pressable>
					<View style={{ alignItems: "flex-end" }}>
						<AppText weight="bold">{money(itemRent(it, g))}</AppText>
						<AppText size="sm" color="muted">{it.returnedAt ? "Returned" : it.deliveredAt ? "Delivered" : ""}</AppText>
					</View>
				</View>
			);
		}),
		alterations: altsOf(b).length
			? altsOf(b).map((it) => (
				<Kv key={it.gid} label={`${gOf(it.gid).name}\n${it.alt!.loc} · ${it.alt!.req}\n${it.alt!.tailor} · due ${dfmt(it.alt!.due)}`} value={<Badge status={it.alt!.status} />} />
			))
			: [<AppText key="n" color="muted">No alterations on this booking.</AppText>],
		handover: b.handovers.length
			? b.handovers.map((h, i) => <Kv key={i} label={titleCase(h.kind)} value={`${h.name}\n${h.self ? "Customer" : "Other person"} · ID ${h.idOk ? "checked" : "not checked"} · ${h.staff}`} />)
			: [<AppText key="n" color="muted">Nothing handed over yet.</AppText>],
		damages: b.damages.length
			? b.damages.map((d, i) => <Kv key={i} label={gOf(d.gid).name} value={`${d.desc || d.missing || "Missing items"}\nRepair ${money(d.repair)}${d.replace ? " · Replacement " + money(d.replace) : ""}`} />)
			: [<AppText key="n" color="muted">No damage recorded.</AppText>]
	}[tab];

	return (
		<>
			<Screen title={b.id} bar={bar} right={<Button icon="dots" variant="ghost" square accessibilityLabel="Actions" onPress={() => setSheet("actions")} />}>
				<Hero>
					<Row>
						<Avatar name={c.name} size={48} />
						<Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: "/customer/[id]", params: { id: c.id } })}>
							<AppText size="xl" weight="bold" numberOfLines={1}>{c.name}</AppText>
							<AppText size="sm" color="muted" mono>{c.phone}</AppText>
						</Pressable>
						<Badge status={effStatus(b, cfg)} />
					</Row>
					{inv && inv.status !== "cancelled" ? (
						<>
							<Row gap={16}>
								<View style={{ flex: 1 }}>
									<AppText size="sm" weight="bold" color="muted">Total</AppText>
									<AppText size="display" weight="heavy">{money(tot)}</AppText>
								</View>
								<View style={{ flex: 1, paddingLeft: 16, borderLeftWidth: 1, borderLeftColor: colors.border }}>
									<AppText size="sm" weight="bold" color="muted">Balance due</AppText>
									<AppText size="display" weight="heavy" style={{ color: bal ? colors.warningText : colors.success }}>{money(bal)}</AppText>
								</View>
							</Row>
							<View>
								<Progress pct={(paid / (tot || 1)) * 100} />
								<AppText size="sm" color="muted">{money(paid)} paid of {money(tot)}</AppText>
							</View>
						</>
					) : <AppText color="muted">{b.status === "cancelled" ? "Invoice cancelled" : "Not billed"}</AppText>}
				</Hero>

				<View style={{ marginTop: 12 }}><NextStepNote booking={b} /></View>

				<Card><Stepper steps={st.steps} current={st.cur} /></Card>

				<Card title="Booking details">
					<KvList rows={[
						["Customer", `${c.name}\n${c.phone}`],
						["Branch", branchName],
						["Booked on", dfmt(b.booked)],
						["Pickup", dfmt(b.pickup) + (b.ptime ? ", " + tfmt(b.ptime) : "")],
						["Expected return", dfmt(b.ret)],
						["Actual return", dfmt(b.actual)],
						["Sales person", b.staff],
						["Handled by", b.handledBy],
						["Notes", b.notes || "-"]
					]} />
				</Card>

				<Card>
					<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["alterations", "Alterations"], ["handover", "Handover"], ["damages", "Damages"]]} />
					{tabBody}
				</Card>

				<Card title="Payment">
					{inv ? (
						<>
							<KvList rows={[
								["Rental total (before tax)", money(rentalOf(b, garments))],
								["Invoice", <Row key="i" gap={6}><AppText weight="semibold">{inv.no}</AppText><Badge status={inv.status} /></Row>],
								...(inv.discount ? [["Discount", "- " + money(inv.discount)] as [string, string]] : []),
								[`Tax (${cfg.tax}%)`, money(inv.tax)],
								...(inv.lateFee ? [["Late fee", money(inv.lateFee)] as [string, string]] : []),
								["Invoice total", money(tot), true],
								["Paid", money(paid)],
								["Balance", <AppText key="b" weight="semibold" color={bal ? "danger" : "success"}>{money(bal)}</AppText>]
							]} />
							<Progress pct={(paid / (tot || 1)) * 100} />
							{inv.payments.map((x, i) => <AppText key={i} size="sm" color="muted" style={{ marginTop: 4 }}>{dfmt(x.date)} · {money(x.amt)} · {titleCase(x.mode)}{x.ref ? " · " + x.ref : ""}</AppText>)}
							<View style={{ marginTop: 12, gap: 8 }}>
								<Row><Button label="View invoice" icon="receipt" variant="ghost" size="sm" flex={1} onPress={() => setSheet("invoice")} /><Button label="WhatsApp" icon="chat" variant="ghost" size="sm" flex={1} onPress={() => toast("Invoice sent on WhatsApp")} /></Row>
								{bal > 0 ? <Button label="Add payment" block onPress={() => setSheet("pay")} /> : null}
							</View>
						</>
					) : <AppText color="muted">Not billed</AppText>}
					{cfg.deposit && b.deposit ? (
						<View style={{ marginTop: 16 }}>
							<AppText weight="bold" style={{ marginBottom: 4 }}>Security deposit</AppText>
							<KvList rows={[["Required", money(b.deposit.required)], ["Collected", money(b.deposit.collected)]]} />
						</View>
					) : null}
				</Card>

				<Card title="Timeline">
					<Stack gap={12}>
						{b.history.slice().reverse().map((h, i) => (
							<View key={i} style={{ flexDirection: "row", gap: 10 }}>
								<View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent, marginTop: 5 }} />
								<View style={{ flex: 1 }}>
									<AppText size="md">{h[0]}</AppText>
									<AppText size="xs" color="muted">{h[1]} · {h[2]}</AppText>
								</View>
							</View>
						))}
					</Stack>
				</Card>
			</Screen>

			<Sheet visible={sheet === "actions"} title="Booking actions" onClose={close}>
				{canEdit ? <PickRow title="Edit booking" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={openEdit} /> : null}
				{canCancel ? <PickRow title="Cancel booking" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => setSheet("cancel")} /> : null}
				{inv ? <PickRow title="Add discount" leading={<Icon name="wallet" size={16} color={colors.text} />} onPress={() => setSheet("discount")} /> : null}
				<PickRow title="Print booking details" leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { close(); toast("Printing is not available in the demo build"); }} />
			</Sheet>

			<Sheet visible={sheet === "edit"} title="Edit booking" onClose={close}>
				{b.status !== "delivered" ? (
					<>
						<DateField label="Pickup date" value={edit.pickup} onChange={(v) => setEdit((e) => ({ ...e, pickup: v }))} />
						<DateField label="Pickup time" mode="time" value={edit.ptime} onChange={(v) => setEdit((e) => ({ ...e, ptime: v }))} />
					</>
				) : null}
				<DateField label="Expected return" min={edit.pickup} value={edit.ret} onChange={(v) => setEdit((e) => ({ ...e, ret: v }))} />
				<SelectField label="Sales person" value={edit.staff} onChange={(v) => setEdit((e) => ({ ...e, staff: v }))} options={staff.map((s) => [s.name, s.name])} />
				<TextField label="Notes" multiline value={edit.notes} onChange={(v) => setEdit((e) => ({ ...e, notes: v }))} />
				<Button label="Save changes" block onPress={saveEdit} />
			</Sheet>

			<ReasonSheet visible={sheet === "cancel"} title="Cancel booking" text="This frees the garments and cannot be undone." label="Cancel booking" onClose={close} onConfirm={(reason) => { dispatch(cancelBooking(b.id, reason)); close(); toast("Booking cancelled"); }} />
			<PaymentSheet booking={b} visible={sheet === "pay"} onClose={close} />
			<InvoiceSheet booking={b} visible={sheet === "invoice"} onClose={close} />
			<DiscountSheet booking={b} visible={sheet === "discount"} onClose={close} />
		</>
	);
}

