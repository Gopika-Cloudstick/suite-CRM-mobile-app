import { useState } from "react";
import { GarmentThumb } from "@/modules/inventory/components/GarmentVisuals";
import { Pressable, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { BankField } from "@/common/components/ui/BankField";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { IconTile } from "@/common/components/ui/IconTile";
import { Pill } from "@/common/components/ui/Badge";
import { Row, Stack } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES, todayLocal } from "@/common/config/appConfig";
import { useCfg, useCustomers, useGarments, useSpecial } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { verifyDelivery } from "@/modules/bookings/store/bookingThunks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { PaymentSheet } from "@/modules/bookings/components/PaymentSheet";
import { accGroups, activeItems, balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import { useOnOpen } from "@/common/hooks/useOnOpen";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
}

export function DeliverSheet({ booking: b, visible, onClose }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const depOn = useAppSelector((s) => !!s.branches.branches.find((x) => x.id === b.branch)?.deposit);
	const garments = useGarments();
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const [checked, setChecked] = useState<Record<string, boolean>>({});
	const [scan, setScan] = useState("");
	const [camera, setCamera] = useState(false);
	const [dep, setDep] = useState("");
	const [dmode, setDmode] = useState("cash");
	const [dbank, setDbank] = useState("");
	const [dref, setDref] = useState("");
	const [accOk, setAccOk] = useState<Record<string, string[]>>({});
	const [payOpen, setPayOpen] = useState(false);
	const special = useSpecial();
	useOnOpen(visible, () => { setChecked({}); setScan(""); setDep(""); setDmode("cash"); setDbank(""); setDref(""); setAccOk({}); });

	const bal = balOf(b);
	// Handing over before the pickup date needs "can override early delivery": without it the garments are not verified early either.
	const early = b.pickup > todayLocal() && !special("override_early_delivery");
	const depNeed = !!(depOn && b.deposit && b.deposit.collected < b.deposit.required);
	const items = activeItems(b);
	const left = items.filter((i) => !checked[i.gid]).length;
	const gOf = (id: string) => garments.find((g) => g.id === id)!;
	// Every accessory a garment goes out with is ticked off before it is handed over.
	const accLeft = (gid: string) => accGroups(gOf(gid), items.find((i) => i.gid === gid)!.acc).filter((a) => a.name && !(accOk[gid] ?? []).includes(a.id)).length;
	const accPending = items.filter((i) => checked[i.gid] && accLeft(i.gid) > 0);
	const entered = dep === "" ? (depNeed ? b.deposit!.required : 0) : +dep || 0;

	const mark = (code: string) => {
		const it = items.find((i) => gOf(i.gid).bc === code.trim().toUpperCase());
		if (!it) return toast("That barcode is not on this booking");
		setChecked((p) => ({ ...p, [it.gid]: true }));
		setScan("");
		toast(gOf(it.gid).name + " scanned");
	};

	// The full security deposit is collected before handover; a part payment is not accepted.
	const depositNow = depNeed ? +dep || b.deposit!.required : null;
	const { errors, check } = useFormErrors(() => {
		const e: Record<string, string> = {};
		if (depositNow !== null && depositNow < b.deposit!.required) e.dep = "Collect the full security deposit of " + money(b.deposit!.required);
		if (depositNow !== null && dmode !== "cash" && !dbank) e.bank = "Select the bank";
		return e;
	}, visible);
	const confirm = () => {
		if (left) return toast("Check every garment before verifying");
		if (accPending.length) return toast("Verify all accessories of " + gOf(accPending[0].gid).name + " before handing it over");
		if (!check()) return;
		const deposit = depositNow;
		// Only verifies: the booking becomes Delivered when the pickup handover is confirmed.
		dispatch(verifyDelivery(b.id, deposit, deposit !== null ? { mode: dmode, bank: dmode === "cash" ? "" : dbank, ref: dref.trim() } : undefined));
		onClose();
		toast("Garments verified. Confirm the pickup handover to deliver.");
	};

	const row = (icon: "wallet" | "shield", t: string, s: string, ok: boolean, no: string) => (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
			<IconTile name={icon} size={36} />
			<View style={{ flex: 1 }}>
				<AppText weight="semibold">{t}</AppText>
				<AppText size="sm" color="muted" mono>{s}</AppText>
			</View>
			<Pill label={ok ? "Done" : no} color={ok ? "success" : "warning"} />
		</View>
	);

	return (
		<>
			<Sheet footer={
					<>
						{bal > 0 ? <Button label={"Add payment " + money(bal)} icon="wallet" variant="ghost" block onPress={() => setPayOpen(true)} /> : null}
						<Button label="Verify Garment" icon="check" block disabled={early || left > 0 || bal > 0 || accPending.length > 0} onPress={confirm} />
						<AppText size="xs" color="muted" align="center">{early ? "The pickup date is " + dfmt(b.pickup) + ". Handing over before then needs the 'can override early delivery' permission." : bal > 0 ? "Collect the balance of " + money(bal) + " first." : left ? `${plural(left, "garment")} left to check.` : accPending.length ? "Tick every accessory of " + gOf(accPending[0].gid).name + "." : "All set. Verify, then confirm the pickup handover to deliver."}</AppText>
					</>
				} visible={visible} title={"Verify garments " + b.id} onClose={onClose}>
				<Row>
					<View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.surface2 }}>
						<Avatar name={c.name} />
						<View style={{ flex: 1 }}>
							<AppText weight="bold">{c.name}</AppText>
							<AppText size="sm" color="muted">{c.phone} · {plural(items.length, "garment")} · Return due {dfmt(b.ret)}</AppText>
						</View>
					</View>
				</Row>
				<View>
					<AppText size="sm" weight="bold" color="muted">Before you verify</AppText>
					{row("wallet", "Balance collected", (b.invoice ? b.invoice.no + ": " : "") + (bal ? money(bal) + " still due" : money(paidOf(b)) + " of " + money(invTotal(b))), !bal, "Due")}
					{depOn && b.deposit ? row("shield", "Security deposit", money(b.deposit.required) + ", refunded after return", !depNeed, "To collect") : null}
				</View>
				<Row>
					<View style={{ flex: 1 }}>
						<TextField label="Scan garment barcode" placeholder="Scan or type the barcode, then press done" value={scan} onChange={setScan} autoCapitalize="characters" onSubmit={() => mark(scan)} />
					</View>
					<View style={{ paddingTop: 22 }}><Button icon="scan" square accessibilityLabel="Scan with camera" onPress={() => setCamera(true)} /></View>
				</Row>
				<AppText size="sm" color="muted">{items.length - left} of {items.length} garments verified</AppText>
				{items.map((it) => {
					const g = gOf(it.gid);
					const on = !!checked[it.gid];
					const groups = accGroups(g, it.acc).filter((a) => a.name);
					return (
						<View key={it.gid} style={{ gap: 8 }}>
						<Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => { setChecked((p) => ({ ...p, [it.gid]: !p[it.gid] })); if (on) setAccOk((p) => ({ ...p, [it.gid]: [] })); }} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, padding: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: 10 }}>
							<GarmentThumb image={g.shown} hex={g.hex} size={44} />
							<View style={{ flex: 1 }}>
								<AppText weight="bold">{g.name}</AppText>
								<AppText size="sm" color="muted">{[g.size ? "Size " + g.size : "", g.color].filter(Boolean).join(" / ")}{on ? "" : " · Tap to verify"}</AppText>
								<AppText size="sm" color="muted" mono>{g.bc}</AppText>
							</View>
							{on ? <Icon name="check" size={16} color={colors.primary} /> : null}
						</Pressable>
						{on && groups.length ? (
							<View style={{ gap: 6, paddingLeft: 12 }}>
								<AppText size="sm" color="muted">Accessories to hand over:</AppText>
								{groups.map((a) => {
									const ok = (accOk[it.gid] ?? []).includes(a.id);
									return (
										<Pressable key={a.id} accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setAccOk((p) => ({ ...p, [it.gid]: ok ? (p[it.gid] ?? []).filter((x) => x !== a.id) : [...(p[it.gid] ?? []), a.id] }))} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 10 }}>
											<View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: ok ? colors.primary : colors.border, backgroundColor: ok ? colors.primary : "transparent", alignItems: "center", justifyContent: "center" }}>{ok ? <Icon name="check" size={14} color={colors.onPrimary} /> : null}</View>
											<AppText>{a.name}{a.qty > 1 ? " ×" + a.qty : ""}</AppText>
										</Pressable>
									);
								})}
							</View>
						) : null}
						</View>
					);
				})}
				{depNeed ? (
					<Card title="Security deposit">
						<Stack>
							<TextField label="Amount" keyboard="decimal-pad" placeholder={String(b.deposit!.required)} hint={"Required " + money(b.deposit!.required)} error={errors.dep} value={dep} onChange={setDep} />
							<SelectField label="Mode" value={dmode} onChange={setDmode} options={PAY_MODES} />
							{dmode !== "cash" ? <BankField req error={errors.bank} value={dbank} onChange={setDbank} /> : null}
							<TextField label="Reference" value={dref} onChange={setDref} />
							<AppText size="sm" color="muted">Entered {money(entered)} of {money(b.deposit!.required)}</AppText>
						</Stack>
					</Card>
				) : null}
			</Sheet>
			<PaymentSheet booking={b} visible={payOpen} onClose={() => setPayOpen(false)} />
			<CameraScanner visible={camera} onClose={() => setCamera(false)} onScanned={(code) => { setCamera(false); mark(code); }} />
		</>
	);
}
