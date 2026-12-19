import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Banner } from "@/common/components/ui/Feedback";
import { Card } from "@/common/components/ui/Card";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { PickRow, Row, Stack } from "@/common/components/ui/Rows";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { TODAY } from "@/common/config/appConfig";
import { useAccessoryStock, useAllBookings, useCfg, useGarments, useSalesStaff, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { BookingDraft } from "../../types/booking.types";
import { canBook, rentable } from "../../utils/bookingMath";
import { AccessoryStepper } from "../AccessoryStepper";
import { garmentAccessoriesOnServer } from "@/common/api/writes";
import { AccessorySheet } from "@/modules/inventory/components/InventorySheets";
import { accessoriesOfBranch, canChangeGarmentAccessories, homeBranchOf } from "@/modules/inventory/utils/accessories";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import { Sheet } from "@/common/components/ui/Sheet";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { CameraScanner } from "./CameraScanner";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
	errors?: Record<string, string>;
}

export function GarmentsStep({ draft, set, errors = {} }: Props) {
	const scope = useScope();
	const cfg = useCfg();
	const { colors } = useTheme();
	const garments = useGarments();
	const stock = useAccessoryStock();
	const staff = useSalesStaff("Sales", draft.branch);
	const branches = useAppSelector((s) => s.branches.branches);
	const [q, setQ] = useState("");
	const [scan, setScan] = useState(false);
	const catalogue = useAppSelector((s) => s.inventory.accessories);
	const [pickFor, setPickFor] = useState<number | null>(null); // item the "Add existing accessory" picker is for
	const [newFor, setNewFor] = useState<number | null>(null); // item the "Add new accessory" form is for
	const [chosen, setChosen] = useState<string[]>([]);
	const [confirming, setConfirming] = useState(false); // the picked accessories wait here for an explicit confirmation
	// A garment takes its accessories from the branch it belongs to; the ones it does not have yet are what can be added.
	const optionsFor = (gm: Garment) => accessoriesOfBranch(catalogue, homeBranchOf(gm)).filter((a) => a.active && !gm.acc.some((x) => x.id === a.id));
	const garmentOfItem = (i: number) => garments.find((x) => x.id === draft.items[i]?.gid);
	// Links accessories to the garment itself (saved on the server, like the website's "Add accessory" on a garment), so they
	// price, invoice and return like the garment's other accessories.
	const addExtra = (i: number, list: { id: string; name: string }[]) => {
		const it = draft.items[i];
		const gm = it && garments.find((x) => x.id === it.gid);
		if (!gm) return;
		const fresh = list.filter((a) => !gm.acc.some((y) => y.id === a.id));
		if (!fresh.length) return;
		void garmentAccessoriesOnServer(gm.id, [...gm.acc.map((a) => a.id), ...fresh.map((a) => a.id)], fresh.length === 1 ? "Accessory " + fresh[0].name + " added to this garment" : fresh.length + " accessories added to this garment");
	};

	const bookings = useAllBookings();
	const g = (id: string) => garments.find((x) => x.id === id)!;
	// A garment can be chosen when nothing else holds it on the pickup to return days (and the days between rentals).
	const free = (x: (typeof garments)[number]) => canBook(x, draft.pickup, draft.ret, bookings, cfg.bufferDays);
	const clash = draft.items.map((i) => g(i.gid)).filter((x) => x && !free(x));
	const LIMIT = 5;
	// Search matches every identifier a user may type (product id, barcode, name, colour, brand, category, size), ignoring case and
	// punctuation; every word typed must match. While searching, only the results are listed, directly under the search field.
	const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
	const words = norm(q).split(/\s+/).filter(Boolean);
	const hay = (x: (typeof garments)[number]) => norm([x.id, x.bc, x.name, x.color, x.brand, x.cat, x.size].join(" "));
	const matches = garments.filter((x) => x.branch === draft.branch && free(x) && !draft.items.some((i) => i.gid === x.id) && words.every((w) => hay(x).includes(w)));
	const searching = words.length > 0;
	const avail = searching ? matches : matches.slice(0, LIMIT);
	// Like the website, a product that is booked for these dates still turns up when searched for, marked as not available, so the
	// person sees it exists and why it can't be added (instead of "No garments match"). It is listed after the available ones.
	const why = (x: (typeof garments)[number]) => (rentable(x) ? "This product is not available for these dates" : "This product is not available: " + (x.status === "inspection" ? "under inspection after its return" : x.status));
	const blocked = searching ? garments.filter((x) => x.active && x.branch === draft.branch && !free(x) && !draft.items.some((i) => i.gid === x.id) && words.every((w) => hay(x).includes(w))) : [];
	const add = (gid: string) => { set("items", [...draft.items, { gid, acc: [], alt: { on: false, loc: "", req: "", desc: "", tailor: "", due: "" } }]); setQ(""); };
	const onScanned = (code: string) => {
		setScan(false);
		const any = garments.find((x) => x.bc === code.toUpperCase() && x.branch === draft.branch && x.active);
		if (any && !free(any)) return toast(any.name + " (" + any.bc + ") is not available for these dates");
		const hit = any;
		if (!hit) return toast("No garment with that barcode is available in this branch");
		if (draft.items.some((i) => i.gid === hit.id)) return toast("Already added");
		add(hit.id);
		toast(hit.name + " added");
	};

	return (
		<>
			<Card collapsible title="Find garment">
				<Stack>
					<SelectField label="Branch" req error={errors.branch} value={draft.branch} onChange={(v) => { set("branch", v); set("staff", ""); }} options={branches.map((b) => [b.id, b.name])} disabled={draft.items.length > 0 || !scope.all} />
					<SelectField label="Sales person" error={errors.staff} req={!(cfg.bulkThreshold > 0 && draft.items.length >= cfg.bulkThreshold)} value={draft.staff} onChange={(v) => set("staff", v)} options={staff.map((s) => [s.name, s.name])} placeholder="Select sales person" />
					<DateField label="Pickup date" req error={errors.pickup} min={TODAY} value={draft.pickup} onChange={(v) => { set("pickup", v); if (!draft.ret || draft.ret <= draft.pickup || draft.ret < v) set("ret", v); }} />
					<DateField label="Return date" req error={errors.ret} min={draft.pickup} value={draft.ret} onChange={(v) => set("ret", v)} />
					<Row>
						<SearchBox flat value={q} onChangeText={setQ} placeholder="Type barcode or name" />
						<Button icon="scan" variant="ghost" square accessibilityLabel="Scan barcode" onPress={() => setScan(true)} />
					</Row>
					<Stack gap={8}>
						{avail.length || blocked.length ? avail.map((x) => (
							<PickRow key={x.id} title={x.name} subtitle={`${x.bc} · ${x.size} · ${x.color}`} leading={<GarmentThumb image={x.shown} hex={x.hex} size={44} />} right={<AppText weight="bold">{money(x.rent)}</AppText>} onPress={() => add(x.id)} />
						)) : <AppText size="sm" color="muted">{searching ? "No garments match your search." : "No garments are available in this branch for these dates."}</AppText>}
						{blocked.map((x) => (
								<PickRow key={x.id} title={x.name} subtitle={`${x.bc} · ${x.size} · ${x.color}`} warn={why(x)} leading={<GarmentThumb image={x.shown} hex={x.hex} size={44} />} right={<AppText weight="bold">{money(x.rent)}</AppText>} onPress={() => toast(why(x))} />
							))}
							{!searching && matches.length > LIMIT ? <AppText size="sm" color="muted">Showing {LIMIT} of {matches.length} garments. Search by name or barcode to find others.</AppText> : null}
					</Stack>
				</Stack>
			</Card>

			<View style={{ marginTop: clash.length || (cfg.bulkThreshold > 0 && draft.items.length >= cfg.bulkThreshold) ? 16 : 0 }}>
			{cfg.bulkThreshold > 0 && draft.items.length >= cfg.bulkThreshold ? <Banner color="info" title="Bulk booking" text={"With " + cfg.bulkThreshold + " or more garments the booking is assigned automatically to " + ({ sales: "a sales person", manager: "a manager", tailor: "a tailor", accountant: "an accountant" } as Record<string, string>)[cfg.bulkStaffType] + " (" + (cfg.bulkRule === "round_robin" ? "the one longest without a booking" : "the one with the fewest open bookings") + ")."} /> : null}
			{clash.length ? <Banner color="warning" title="Already booked for these dates" text={clash.map((x) => x.name + " (" + x.bc + ")").join(", ") + (clash.length === 1 ? " is" : " are") + " held by another booking on these days, so can't be rented. Change the dates or remove " + (clash.length === 1 ? "it" : "them") + "."} /> : null}
			</View>
			<Card collapsible title={`Selected garments (${draft.items.length})`}>
				{draft.items.length ? draft.items.map((it, i) => {
					const gm = g(it.gid);
					return (
						<View key={it.gid} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<Row>
								<GarmentThumb image={gm.shown} hex={gm.hex} size={56} />
								<View style={{ flex: 1 }}>
									<AppText weight="bold">{gm.name}</AppText>
									<AppText size="sm" color="muted">{gm.bc} · {gm.size} · {money(gm.rent)}</AppText>
								</View>
								<Pressable accessibilityLabel="Remove" accessibilityRole="button" onPress={() => set("items", draft.items.filter((_, k) => k !== i))} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
									<Icon name="x" size={16} color={colors.text} />
								</Pressable>
							</Row>
							{gm.acc.length ? <AccessoryStepper garment={gm} value={it.acc} max={(id) => (stock[id] == null ? Infinity : Math.max(0, stock[id] - draft.items.reduce((n, x, k) => n + (k === i ? 0 : x.acc.filter((y) => y === id).length), 0)))} onChange={(acc) => set("items", draft.items.map((x, k) => (k === i ? { ...x, acc, accAlt: Object.fromEntries(Object.entries(x.accAlt ?? {}).filter(([id]) => acc.includes(id))) } : x)))} /> : null}
							<View style={{ marginTop: spacing.s3 }}><Row wrap gap={spacing.s2}>
								{canChangeGarmentAccessories(scope, gm) && optionsFor(gm).length > 0 ? <Button label="Add existing accessory" icon="plus" variant="ghost" size="sm" onPress={() => { setChosen([]); setPickFor(i); }} /> : null}
								{canChangeGarmentAccessories(scope, gm) ? <Button label="Add new accessory" icon="plus" variant="ghost" size="sm" onPress={() => setNewFor(i)} /> : null}
							</Row></View>
						</View>
					);
				}) : <AppText color={errors.items ? "danger" : "muted"}>{errors.items ?? "No garments added yet."}</AppText>}
					{draft.items.length && errors.items ? <AppText size="xs" color="danger" accessibilityRole="alert" style={{ marginTop: 8 }}>{errors.items}</AppText> : null}
			</Card>
			<Sheet
					visible={pickFor !== null && !confirming}
					title="Add existing accessory"
					onClose={() => setPickFor(null)}
					footer={<Button label={chosen.length ? "Add " + chosen.length + " selected" : "Add selected"} block disabled={chosen.length === 0} onPress={() => setConfirming(true)} />}
				>
					{pickFor !== null && draft.items[pickFor] ? (garmentOfItem(pickFor) ? optionsFor(garmentOfItem(pickFor)!) : []).map((a) => (
						<PickRow key={a.id} title={a.name} subtitle={a.available != null ? a.available + " in stock" : undefined} right={<AppText size="sm" weight="bold">{money(a.price)}</AppText>} on={chosen.includes(a.id)} onPress={() => setChosen((x) => (x.includes(a.id) ? x.filter((y) => y !== a.id) : [...x, a.id]))} />
					)) : null}
				</Sheet>
				<ConfirmSheet
					visible={confirming && pickFor !== null}
					title="Add to accessory list?"
					danger={false}
					label="Confirm and add"
					text={(pickFor !== null && draft.items[pickFor] ? "Add " + catalogue.filter((a) => chosen.includes(a.id)).map((a) => a.name).join(", ") + " to the accessory list of " + (garments.find((x) => x.id === draft.items[pickFor].gid)?.name ?? "this garment") + "? They are saved on the garment only when you confirm." : "")}
					onClose={() => setConfirming(false)}
					onConfirm={() => { if (pickFor !== null) addExtra(pickFor, catalogue.filter((a) => chosen.includes(a.id))); setConfirming(false); setPickFor(null); setChosen([]); }}
				/>
				<AccessorySheet visible={newFor !== null} accessory={null} branch={newFor !== null && garmentOfItem(newFor) ? homeBranchOf(garmentOfItem(newFor)!) : undefined} onClose={() => setNewFor(null)} onSaved={(a) => { if (newFor !== null) addExtra(newFor, [a]); }} />
				<CameraScanner visible={scan} onClose={() => setScan(false)} onScanned={onScanned} />
		</>
	);
}
