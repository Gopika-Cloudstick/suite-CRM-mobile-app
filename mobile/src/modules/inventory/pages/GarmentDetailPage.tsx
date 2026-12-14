import { useState, type ReactElement } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Half, Kpi, KpiGrid, ListItem, Row, Stack } from "@/common/components/ui/Rows";
import { Section } from "@/common/components/ui/Section";
import { useAllBookings, useBookings, useCan, useGarment, useSpecial } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { useAppSelector } from "@/store/hooks";
import { BookingCard } from "@/modules/bookings/components/BookingCard";
import { itemAlts, rentable } from "@/modules/bookings/utils/bookingMath";
import { garmentDamageOnServer, garmentRemoveOnServer, garmentRetireOnServer } from "@/common/api/writes";
import { DamageSheet, GarmentTransferSheet, RepairSheet } from "../components/InventorySheets";
import { GarmentFormSheet } from "../components/GarmentFormSheet";
import { BarcodeView, GarmentThumb, PhotoViewer } from "../components/GarmentVisuals";
import { DAMAGE_LABEL, gradeLabel, lastRented, movementLabel } from "../utils/inventoryStats";
import type { ColorName } from "@/common/theme/tokens";

type Dialog = "" | "edit" | "transfer" | "damage" | "repair" | "return" | "writeoff" | "retire" | "remove";

export default function GarmentDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const can = useCan();
	// Putting a repaired garment back into available stock needs "can approve repair", as on the website.
	const mayApproveRepair = useSpecial()("approve_repair");
	const g = useGarment(id);
	const bookings = useBookings();
	const allBookings = useAllBookings();
	const branches = useAppSelector((s) => s.branches.branches);
	const damages = useAppSelector((s) => s.inventory.damages);
	const movements = useAppSelector((s) => s.inventory.movements);
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const [dialog, setDialog] = useState<Dialog>("");
	const close = () => setDialog("");
	const [zoom, setZoom] = useState(false);
	if (!g) return <Screen title="Garment"><Empty text="Garment not found" /></Screen>;

	const nameOf = (bid?: string) => branches.find((b) => b.id === bid)?.name ?? "-";
	const bs = bookings.filter((b) => b.items.some((i) => i.gid === g.id)).sort((a, b) => b.pickup.localeCompare(a.pickup));
	const cur = bs.find((b) => ["booked", "ready_to_deliver", "delivered"].includes(b.status));
	const bookedNow = bs.filter((b) => ["booked", "ready_to_deliver"].includes(b.status)).length;
	const last = lastRented(g.id, allBookings);
	const statusColor: ColorName = g.status === "damaged" ? "danger" : g.status === "available" ? "success" : "warning";
	const onLoan = g.active && !!g.home && g.home !== g.branch;

	const records = damages.filter((d) => d.gid === g.id).slice().reverse();
	const open = records.find((d) => d.status === "reported" || d.status === "in_repair");
	// Damage records live only in this session, but the server's movement history survives: the latest damage step of a damaged
	// garment tells whether its repair has started (so Return to stock still shows after a restart or a refresh).
	const lastStep = movements.filter((m) => m.gid === g.id && ["damaged", "repair_started", "repaired", "written_off"].includes(m.type)).sort((a, b) => b.at.localeCompare(a.at) || Number(b.id.slice(1)) - Number(a.id.slice(1)))[0];
	const inRepair = g.status === "damaged" && (open ? open.status === "in_repair" : lastStep?.type === "repair_started");
	const alts = bs.flatMap((b) => b.items.filter((i) => i.gid === g.id && i.status !== "removed").flatMap((i) => itemAlts(i).map((a) => ({ b, a }))));
	const trs = transfers.filter((t) => t.kind === "garment" && t.code === g.bc);
	const history = movements.filter((m) => m.gid === g.id).slice().sort((a, b) => b.at.localeCompare(a.at) || Number(b.id.slice(1)) - Number(a.id.slice(1)));

	const mayChange = can("Inventory", "change");
	const mayTransfer = can("Stock transfer", "change") && g.active && ["available", "booked", "ready_to_deliver"].includes(g.status);
	const damaged = g.active && g.status === "damaged";
	const canRetire = g.active && g.status !== "retired" && !damaged;
	const canRemove = g.active && ["available", "retired"].includes(g.status);

	return (
		<>
			<Screen title={g.name}>
				<Card>
					<Row>
						{g.shown ? (
							<Pressable onPress={() => setZoom(true)} accessibilityRole="imagebutton" accessibilityLabel={`Photo of ${g.name}. Tap to enlarge`}>
								<GarmentThumb image={g.shown} hex={g.hex} size={72} />
							</Pressable>
						) : <GarmentThumb image={g.shown} hex={g.hex} size={72} />}
						<View style={{ flex: 1, gap: 6 }}>
							<AppText size="lg" weight="bold">{g.name}</AppText>
							<AppText size="sm" color="muted" mono>{g.bc}</AppText>
							<Row wrap>
								{g.active ? <Badge status={g.status} /> : <Pill label="Removed" color="statusRetired" />}
								{onLoan ? <Pill label={"On loan to " + nameOf(g.branch)} color="warning" /> : null}
							</Row>
						</View>
					</Row>
				</Card>
				<View style={{ marginTop: 12 }}>
					<KpiGrid>
						<Half><Kpi label="Times rented" value={g.rents} hint={(g.rents ? "Completed rentals" : "Never rented") + (bookedNow ? `, ${bookedNow} booked now` : "")} /></Half>
						<Half><Kpi label="Out now" value={cur ? 1 : 0} color={cur ? "warning" : undefined} hint={cur ? "On booking " + cur.id : "Not on a booking"} /></Half>
						<Half><Kpi label="Last rented" value={last ? dfmt(last) : "-"} /></Half>
						<Half><Kpi label="Status" value={STATUS[g.status][0]} color={statusColor} hint={!g.active ? "Removed from stock" : onLoan ? "On loan to " + nameOf(g.branch) : "In stock"} /></Half>
					</KpiGrid>
				</View>

				{mayChange || mayTransfer ? (
					<View style={{ marginTop: 16, gap: 12 }}>
						<Row>
							<Button label="Book this" flex={1} disabled={!rentable(g)} onPress={() => router.push({ pathname: "/booking/new", params: { garment: g.id } })} />
							{mayChange ? <Button label="Edit" icon="edit" variant="ghost" flex={1} onPress={() => setDialog("edit")} /> : null}
						</Row>
						{(() => {
							const actions: ReactElement[] = [];
							if (mayTransfer) actions.push(<Button key="transfer" label="Transfer" icon="swap" variant="ghost" flex={1} onPress={() => setDialog("transfer")} />);
							if (mayChange && g.active && g.status === "available") actions.push(<Button key="damage" label="Mark damaged" variant="ghost" flex={1} onPress={() => setDialog("damage")} />);
							if (mayChange && damaged && !inRepair) actions.push(<Button key="repair" label="Repair" variant="ghost" flex={1} onPress={() => setDialog("repair")} />);
							if (mayChange && mayApproveRepair && damaged && inRepair) actions.push(<Button key="return" label="Return to stock" variant="ghost" flex={1} onPress={() => setDialog("return")} />);
							if (mayChange && damaged) actions.push(<Button key="writeoff" label="Write off" variant="danger" flex={1} onPress={() => setDialog("writeoff")} />);
							if (mayChange && canRetire) actions.push(<Button key="retire" label="Retire" variant="danger" flex={1} onPress={() => setDialog("retire")} />);
							if (mayChange && canRemove) actions.push(<Button key="remove" label="Remove" variant="danger" flex={1} onPress={() => setDialog("remove")} />);
							const rows: ReactElement[][] = [];
							for (let i = 0; i < actions.length; i += 2) rows.push(actions.slice(i, i + 2));
							return rows.map((pair, i) => (
								<Row key={i}>
									{pair}
									{pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
								</Row>
							));
						})()}
					</View>
				) : (
					<View style={{ marginTop: 16 }}><Button label="Book this" block disabled={!rentable(g)} onPress={() => router.push({ pathname: "/booking/new", params: { garment: g.id } })} /></View>
				)}

				<Section title="Details" />
				<Card style={{ marginTop: 0 }}>
					<KvList
						rows={[
							["Status", g.active ? STATUS[g.status][0] + (onLoan ? " (on loan to " + nameOf(g.branch) + ")" : "") : STATUS[g.status][0] + " (removed)"],
							["Category", g.cat || "-"],
							["Brand", g.brand || "-"],
							["Size / colour", [g.size, g.color].filter(Boolean).join(" / ") || "-"],
							["Condition", gradeLabel(g.grade)],
							["Branch", nameOf(g.branch) + (g.home && g.home !== g.branch ? " (home: " + nameOf(g.home) + ")" : "")],
							["Purchase", money(g.cost) + (g.bought ? " on " + dfmt(g.bought) : "")],
							["Rental price", money(g.rent)],
							["Times rented", String(g.rents)],
							["Accessories", g.acc.length ? g.acc.map((a) => `${a.name} (${money(a.price)})`).join(", ") : "None"],
							...(g.retireReason ? [["Retired because", g.retireReason] as [string, string]] : []),
							["Description", g.desc || "-"]
						]}
					/>
				</Card>

				<Section title="Barcode" />
				<Card style={{ marginTop: 0 }}><BarcodeView value={g.bc} /></Card>

				<Section title="Current booking" />
				{cur ? <Stack><BookingCard booking={cur} /></Stack> : <AppText color="muted">Not on an active booking</AppText>}

				<Section title="Damage records" />
				{records.length ? (
					<Stack>
						{records.map((d) => (
							<Card key={d.id} style={{ marginTop: 0 }}>
								<Row between>
									<AppText weight="bold" style={{ flex: 1 }}>{d.description}</AppText>
									<Pill label={DAMAGE_LABEL[d.status] ?? titleCase(d.status)} color={d.status === "resolved" ? "success" : d.status === "written_off" ? "statusRetired" : "danger"} />
								</Row>
								<AppText size="sm" color="muted">{dfmt(d.at.slice(0, 10))}{d.missing ? " - Missing: " + d.missing : ""} - Repair cost {money(d.repairCost)}</AppText>
								{d.events.length > 1 ? (
									<View style={{ marginTop: 8, gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
										{d.events.map((e, i) => <AppText key={i} size="sm" color="muted">{DAMAGE_LABEL[e.status] ?? e.status} - {dfmt(e.at.slice(0, 10))} by {e.by}{e.repairCost !== undefined ? " - Repair cost " + money(e.repairCost) : ""}{e.note ? " - " + e.note : ""}</AppText>)}
									</View>
								) : null}
							</Card>
						))}
					</Stack>
				) : <AppText color="muted">No damage recorded</AppText>}

				<Section title="Rental history" />
				<Stack>{bs.length ? bs.map((b) => <BookingCard key={b.id} booking={b} />) : <Empty text="Not rented yet" />}</Stack>

				<Section title="Alterations" />
				{alts.length ? (
					<Stack>
						{alts.map(({ b, a }, i) => (
							<ListItem key={b.id + i} title={[a.loc, a.req].filter(Boolean).join(": ") || "Alteration"} subtitle={b.id} lines={[a.tailor ? "Tailor " + a.tailor : "No tailor yet", a.due ? "Due " + dfmt(a.due) : ""].filter(Boolean)} right={<Badge status={a.status} />} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })} />
						))}
					</Stack>
				) : <AppText color="muted">No alterations</AppText>}

				<Section title="Transfers" />
				{trs.length ? (
					<Stack>
						{trs.map((t) => (
							<ListItem key={t.id} title={`${t.from} → ${t.to}`} subtitle={`${titleCase(t.type)} · ${dfmt(t.date)}`} lines={[...(t.type === "temporary" ? [`Expected return ${t.expected ? dfmt(t.expected) : "-"}${t.returned ? " · Returned " + dfmt(t.returned) : ""}`] : []), ...(t.note ? [t.note] : [])]} right={<Badge status={t.status} />} />
						))}
					</Stack>
				) : <AppText color="muted">No transfers</AppText>}

				<Section title="Movement history" />
				{history.length ? (
					<Stack>
						{history.map((m) => (
							<ListItem key={m.id} title={movementLabel(m.type)} subtitle={`${dfmt(m.at.slice(0, 10))} ${m.at.slice(11)} · ${nameOf(m.branch)}`} lines={[...(m.from || m.to ? [`${m.from ? STATUS[m.from]?.[0] ?? m.from : "-"} → ${m.to ? STATUS[m.to]?.[0] ?? m.to : "-"}`] : []), `By ${m.by}`, ...(m.note ? [m.note] : [])]} />
						))}
					</Stack>
				) : <AppText color="muted">No movements</AppText>}
			</Screen>
			{g.shown ? <PhotoViewer image={g.shown} visible={zoom} onClose={() => setZoom(false)} /> : null}

			<GarmentFormSheet visible={dialog === "edit"} garment={g} onClose={close} />
			<GarmentTransferSheet visible={dialog === "transfer"} garment={g} onClose={close} />
			<DamageSheet visible={dialog === "damage"} garment={g} onClose={close} />
			<RepairSheet visible={dialog === "repair"} garment={g} cost={open?.repairCost} onClose={close} />
			<ReasonSheet visible={dialog === "return"} title="Return to available stock" text="The repair is done and the garment goes back to available stock." label="Return to stock" onClose={close} onConfirm={(note) => { void garmentDamageOnServer(g.id, "return_to_stock", { note }, "Garment returned to available stock"); close(); }} />
			<ReasonSheet visible={dialog === "writeoff"} title="Write off" text="The garment cannot be repaired and leaves the rentable stock." label="Write off" onClose={close} onConfirm={(reason) => { void garmentDamageOnServer(g.id, "write_off", { note: reason }, "Garment written off"); close(); }} />
			<ReasonSheet visible={dialog === "retire"} title="Retire garment" text="Retired garments cannot be booked." label="Retire" onClose={close} onConfirm={(reason) => { void garmentRetireOnServer(g.id, reason); close(); }} />
			<ReasonSheet visible={dialog === "remove"} title="Remove from stock" text="The garment leaves stock but its history is kept." label="Remove" onClose={close} onConfirm={(reason) => { void garmentRemoveOnServer(g.id, reason).then((r) => { if (r !== undefined) router.back(); }); close(); }} />
		</>
	);
}
