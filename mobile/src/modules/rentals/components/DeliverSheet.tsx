import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { IconTile } from "@/common/components/ui/IconTile";
import { Pill } from "@/common/components/ui/Badge";
import { Row, Stack, Swatch } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { PAY_MODES } from "@/common/config/appConfig";
import { useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money, plural } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { deliverBooking } from "@/modules/bookings/store/bookingThunks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { activeItems, balOf, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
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
	const garments = useGarments();
	const c = useCustomers().find((x) => x.id === b.cust)!;
	const [checked, setChecked] = useState<Record<string, boolean>>({});
	const [scan, setScan] = useState("");
	const [camera, setCamera] = useState(false);
	const [dep, setDep] = useState("");
	const [dmode, setDmode] = useState("cash");
	useOnOpen(visible, () => { setChecked({}); setScan(""); setDep(""); setDmode("cash"); });

	const bal = balOf(b);
	const depNeed = !!(cfg.deposit && b.deposit && b.deposit.collected < b.deposit.required);
	const items = activeItems(b);
	const left = items.filter((i) => !checked[i.gid]).length;
	const gOf = (id: string) => garments.find((g) => g.id === id)!;

	const mark = (code: string) => {
		const it = items.find((i) => gOf(i.gid).bc === code.trim().toUpperCase());
		if (!it) return toast("That barcode is not on this booking");
		setChecked((p) => ({ ...p, [it.gid]: true }));
		setScan("");
		toast(gOf(it.gid).name + " scanned");
	};

	const confirm = () => {
		if (left) return toast("Check every garment before delivering");
		// The full security deposit is collected before handover; a part payment is not accepted.
		const deposit = depNeed ? +dep || b.deposit!.required : null;
		if (deposit !== null && deposit < b.deposit!.required) return toast("Collect the full security deposit of " + money(b.deposit!.required));
		dispatch(deliverBooking(b.id, deposit));
		onClose();
		toast(b.id + " delivered");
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
						<Button label="Hand over garments" icon="hanger" block disabled={left > 0 || bal > 0} onPress={confirm} />
						<AppText size="xs" color="muted" align="center">{bal > 0 ? "Collect the balance of " + money(bal) + " first." : left ? `${plural(left, "garment")} left to check.` : "All set. The booking moves to Delivered."}</AppText>
					</>
				} visible={visible} title={"Hand over " + b.id} onClose={onClose}>
				<Row>
					<View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.surface2 }}>
						<Avatar name={c.name} />
						<View style={{ flex: 1 }}>
							<AppText weight="bold">{c.name}</AppText>
							<AppText size="sm" color="muted">{plural(items.length, "garment")} · Return due {dfmt(b.ret)}</AppText>
						</View>
					</View>
				</Row>
				<View>
					<AppText size="sm" weight="bold" color="muted">Before you hand over</AppText>
					{row("wallet", "Balance collected", bal ? money(bal) + " still due" : money(paidOf(b)) + " of " + money(invTotal(b)), !bal, "Due")}
					{cfg.deposit && b.deposit ? row("shield", "Security deposit", money(b.deposit.required) + ", refunded after return", !depNeed, "To collect") : null}
				</View>
				<Row>
					<View style={{ flex: 1 }}>
						<TextField label="Scan garment barcode" placeholder="Type the barcode, then press done" value={scan} onChange={setScan} autoCapitalize="characters" onSubmit={() => mark(scan)} />
					</View>
					<View style={{ paddingTop: 22 }}><Button icon="scan" square accessibilityLabel="Scan with camera" onPress={() => setCamera(true)} /></View>
				</Row>
				{items.map((it) => {
					const g = gOf(it.gid);
					const on = !!checked[it.gid];
					return (
						<Pressable key={it.gid} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setChecked((p) => ({ ...p, [it.gid]: !p[it.gid] }))} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, padding: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: 10 }}>
							<Swatch hex={g.hex} size={36} />
							<View style={{ flex: 1 }}>
								<AppText weight="bold">{g.name}</AppText>
								<AppText size="sm" color="muted">{g.bc}{it.acc.length ? " · " + it.acc.map((a) => g.acc.find((x) => x.id === a)?.name).join(", ") : ""}</AppText>
							</View>
							{on ? <Icon name="check" size={16} color={colors.primary} /> : null}
						</Pressable>
					);
				})}
				{depNeed ? (
					<Card title="Security deposit">
						<Stack>
							<TextField label="Amount" keyboard="decimal-pad" placeholder={String(b.deposit!.required)} hint={"Required " + money(b.deposit!.required)} value={dep} onChange={setDep} />
							<SelectField label="Mode" value={dmode} onChange={setDmode} options={PAY_MODES} />
						</Stack>
					</Card>
				) : null}
			</Sheet>
			<CameraScanner visible={camera} onClose={() => setCamera(false)} onScanned={(code) => { setCamera(false); mark(code); }} />
		</>
	);
}
