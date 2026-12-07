import { View } from "react-native";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { Image } from "expo-image";

import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { Card } from "@/common/components/ui/Card";
import { KvList } from "@/common/components/ui/Kv";
import { useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, plural, tfmt, titleCase } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { activeItems, balOf, invTotal, itemRent, paidOf } from "@/modules/bookings/utils/bookingMath";
import { accLabel, accLines, damageTotal, settlementOf } from "../utils/rentalMath";

const stamp = (at?: string) => (at ? dfmt(at.slice(0, 10)) + (at.length > 10 ? ", " + tfmt(at.slice(11)) : "") : "");

/** Where the booking stands: customer, branch, every date, who sold it and who handled it. */
export function BookingDetailsCard({ booking: b }: { booking: Booking }) {
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const branch = useAppSelector((s) => s.branches.branches.find((x) => x.id === b.branch));
	const address = [c.address, c.city].filter(Boolean).join(", ");
	return (
		<Card collapsible title="Booking details">
			<KvList rows={[
				["Booking", b.id],
				["Customer", `${c.name} (${c.phone})`],
				...(address ? [["Address", address] as [string, string]] : []),
				["Branch", branch?.name || "-"],
				["Booking date", b.booked ? dfmt(b.booked) : "-"],
				["Pickup date", dfmt(b.pickup) + (b.ptime ? ", " + tfmt(b.ptime) : "")],
				["Return due", dfmt(b.ret)],
				["Returned on", b.actual ? dfmt(b.actual) : "-"],
				["Sales person", b.staff || "-"],
				["Handled by", b.handledBy || "-"],
				...(b.notes ? [["Notes", b.notes] as [string, string]] : [])
			]} />
		</Card>
	);
}

/** The invoice, what has been paid, and the late fee, damage and deposit that came with the return. */
export function PaymentSummaryCard({ booking: b }: { booking: Booking }) {
	const cfg = useCfg();
	const inv = b.invoice && b.invoice.status !== "cancelled" ? b.invoice : null;
	const bal = balOf(b);
	const s = settlementOf(b, cfg);
	const full = !!inv && inv.total > 0 && inv.advance + 0.005 >= inv.total;
	return (
		<Card collapsible title="Payment summary">
			<KvList rows={[
				["Invoice", inv ? inv.no : "-"],
				["Rental total", money(inv ? inv.total : 0)],
				[full ? "Full amount paid" : "Advance paid", money(inv?.advance ?? 0)],
				["Paid so far", money(paidOf(b))],
				["Balance due", <AppText key="b" weight="semibold" color={bal > 0 ? "danger" : "success"}>{money(bal)}</AppText>],
				["Late fee", money(s.lateFee)],
				["Damage", money(s.damage)],
				...(b.deposit ? [["Security deposit", money(b.deposit.collected)] as [string, string]] : []),
				["Total billed", money(invTotal(b)), true]
			]} />
		</Card>
	);
}

/** Every garment with its category, size, accessories (and any missing), who handed it over and received it, and its rent. */
export function GarmentsSummaryCard({ booking: b }: { booking: Booking }) {
	const { colors } = useTheme();
	const garments = useGarments();
	const items = activeItems(b);
	const back = items.filter((i) => i.returnedAt).length;
	return (
		<Card collapsible title={`Garments returned (${back} of ${items.length})`}>
			{items.map((it, n) => {
				const g = garments.find((x) => x.id === it.gid)!;
				const acc = accLines(g, it, b);
				return (
					<View key={it.gid} style={{ gap: 3, paddingVertical: 10, borderBottomWidth: n === items.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
						<View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
							<GarmentThumb image={g.shown} hex={g.hex} size={44} />
							<View style={{ flex: 1 }}>
								<AppText weight="bold">{g.name}</AppText>
								<AppText size="sm" color="muted" mono>{g.bc}</AppText>
							</View>
							<View style={{ alignItems: "flex-end", gap: 4 }}>
								<AppText weight="bold">{money(itemRent(it, g))}</AppText>
								<Pill label={it.returnedAt ? "Returned" : it.deliveredAt ? "Delivered" : "Pending"} color={it.returnedAt ? "success" : it.deliveredAt ? "warning" : "muted"} />
							</View>
						</View>
						<AppText size="sm" color="muted">{[g.cat, g.size ? "Size " + g.size : "", g.color].filter(Boolean).join(" · ")}</AppText>
						{acc.length ? <AppText size="sm" color={acc.some((a) => a.missing) ? "danger" : "muted"}>Accessories: {acc.map(accLabel).join(", ")}</AppText> : null}
						<AppText size="sm" color="muted">Handed over: {it.deliveredAt ? `${dfmt(it.deliveredAt)} by ${it.deliveredBy || "staff"}` : "-"}</AppText>
						<AppText size="sm" color="muted">Received back: {it.returnedAt ? `${dfmt(it.returnedAt)} by ${it.returnedBy || "staff"}` : "-"}</AppText>
					</View>
				);
			})}
		</Card>
	);
}

/** Who took the garments away and who brought them back, with the garments that moved without a handover recorded. */
export function HandoverHistoryCard({ booking: b }: { booking: Booking }) {
	const { colors } = useTheme();
	const items = activeItems(b);
	const rows = b.handovers.map((h) => ({ key: h.kind, title: titleCase(h.kind), at: stamp(h.at), lines: [`${h.name}${h.phone ? " (" + h.phone + ")" : ""} - ${h.self ? "the customer" : "a representative"}, ID ${h.idOk ? "checked" : "not checked"}`, h.notes, "Confirmed by " + (h.staff || "staff")].filter(Boolean) }));
	(["pickup", "return"] as const).forEach((k) => {
		if (b.handovers.some((h) => h.kind === k)) return;
		const at = items.map((i) => (k === "pickup" ? i.deliveredAt : i.returnedAt)).filter(Boolean) as string[];
		if (!at.length) return;
		const who = items.map((i) => (k === "pickup" ? i.deliveredBy : i.returnedBy)).find(Boolean);
		rows.push({ key: k, title: titleCase(k), at: dfmt(at[0]), lines: [`${plural(at.length, "garment")} ${k === "pickup" ? "delivered" : "received back"}${who ? " by " + who : ""}`, `The person who ${k === "pickup" ? "took" : "returned"} the garments was not recorded.`] });
	});
	if (!rows.length) return null;
	return (
		<Card collapsible title="Pickup and return details">
			{rows.map((r, n) => (
				<View key={r.key} style={{ gap: 2, paddingVertical: 10, borderBottomWidth: n === rows.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
						<AppText weight="bold">{r.title}</AppText>
						<AppText size="sm" color="muted">{r.at}</AppText>
					</View>
					{r.lines.map((l, i) => <AppText key={i} size="sm" color={i === 0 ? "text" : "muted"}>{l}</AppText>)}
				</View>
			))}
		</Card>
	);
}

/** The damage and missing items recorded on return, each with its cost and the photos taken. */
export function DamagesCard({ booking: b }: { booking: Booking }) {
	const { colors } = useTheme();
	const garments = useGarments();
	if (!b.damages.length) return null;
	return (
		<Card collapsible title={`Damages (${money(damageTotal(b))})`}>
			{b.damages.map((d, n) => {
				const g = garments.find((x) => x.id === d.gid)!;
				return (
					<View key={d.gid + n} style={{ gap: 3, paddingVertical: 10, borderBottomWidth: n === b.damages.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
						<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
							<AppText weight="bold" style={{ flex: 1 }}>{g.name} <AppText size="sm" color="muted" mono>{g.bc}</AppText></AppText>
							<AppText weight="bold">{money(d.repair + d.replace)}</AppText>
						</View>
						<AppText size="sm">{d.desc || "-"}</AppText>
						{d.missing ? <AppText size="sm" color="muted">Missing: {d.missing}</AppText> : null}
						{d.replace ? <AppText size="sm" color="muted">Repair {money(d.repair)} + replacement {money(d.replace)}</AppText> : null}
						{d.photos?.length ? (
							<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
								{d.photos.map((uri) => <Image key={uri} source={{ uri }} accessibilityLabel="Damage photo" style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.surface2 }} contentFit="cover" />)}
							</View>
						) : null}
					</View>
				);
			})}
		</Card>
	);
}
