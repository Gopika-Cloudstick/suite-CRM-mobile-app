import { useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, SwitchGroup, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Kv } from "@/common/components/ui/Kv";
import { Stack } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { takePhoto } from "@/common/utils/photoPicker";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { PaymentLinesEditor, blankPayLine, type PayLine } from "@/modules/bookings/components/PaymentLinesEditor";
import { returnGarment } from "@/modules/bookings/store/bookingThunks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { accGroups } from "@/modules/bookings/utils/bookingMath";
import { useOnOpen } from "@/common/hooks/useOnOpen";

interface Props {
	booking: Booking;
	gid: string;
	date: string;
	visible: boolean;
	onClose: () => void;
	/** Called after a return that left money owing on the invoice, so the payment can be collected next. */
	onOwing?: () => void;
}

const MAX_PHOTOS = 5;

// Receiving one garment back: which accessories are missing (and how many of them), whether it is damaged, what that
// costs, and photos of the damage. Nothing is charged for a garment that comes back whole.
export function InspectSheet({ booking: b, gid, date, visible, onClose, onOwing }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const g = useGarments().find((x) => x.id === gid);
	const [miss, setMiss] = useState<Record<string, number>>({});
	const [dmg, setDmg] = useState(false);
	const [desc, setDesc] = useState("");
	const [repair, setRepair] = useState("");
	const [repl, setRepl] = useState("");
	const [photos, setPhotos] = useState<string[]>([]);
	
	const years = useAppSelector((st) => st.branches.years);
	// After the inspection the server may ask for what is owing (late fee, damage, replacement cost, balance) before it accepts the garment.
	// The sheet then turns into the payment step and stays open until it is paid or the person goes back; nothing is returned before that.
	const [due, setDue] = useState<number | null>(null);
	const [lines, setLines] = useState<PayLine[]>([blankPayLine()]);
	const [busy, setBusy] = useState(false);
	useOnOpen(visible, () => { setMiss({}); setDmg(false); setDesc(""); setRepair(""); setRepl(""); setPhotos([]); setDue(null); setLines([blankPayLine()]); setBusy(false); });
	const it = b.items.find((i) => i.gid === gid);
	const damageForm = useFormErrors(() => (dmg && !desc.trim() ? { desc: "Describe the damage" } : {}), visible);
	const confirm = () => {
		if (!damageForm.check()) return;
		void send();
	};

	const entered = Math.round(lines.reduce((x, l) => x + (+l.amt || 0), 0) * 100) / 100;
	const owing = due ?? 0;
	const payForm = useFormErrors(() => {
		const e: Record<string, string> = {};
		const allAmounts = lines.every((l) => +l.amt > 0);
		lines.forEach((l, i) => {
			if (!(+l.amt > 0)) e["amt" + i] = "Enter an amount";
			else if (allAmounts && entered > owing + 0.01) e["amt" + i] = "Payments add up to more than the " + money(owing) + " due";
			else if (allAmounts && entered < owing - 0.01) e["amt" + i] = "The full " + money(owing) + " must be paid to complete the return";
			if (l.mode !== "cash" && !l.bank) e["bank" + i] = "Select the bank";
		});
		return e;
	}, visible);
	if (!g || !it) return null;
	const groups = accGroups(g, it.acc).filter((a) => a.name);
	const missing = groups.filter((a) => (miss[a.id] ?? 0) > 0);
	const missingIds = missing.flatMap((a) => Array<string>(miss[a.id]).fill(a.id));
	const missingText = missing.map((a) => a.name + (miss[a.id] > 1 ? " × " + miss[a.id] : "")).join(", ");

	const toggle = (id: string, on: boolean) => setMiss((p) => { const n = { ...p }; if (on) n[id] = 1; else delete n[id]; return n; });

	const addPhotos = async () => {
		const left = MAX_PHOTOS - photos.length;
		if (left <= 0) return toast(`Only ${MAX_PHOTOS} photos can be added`);
		const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!perm.granted) {
			if (!perm.canAskAgain) Alert.alert("Photo access is off", "Enable photo access in Settings to attach photos.", [{ text: "Cancel" }, { text: "Open settings", onPress: () => Linking.openSettings() }]);
			else toast("Photo access is needed to attach photos");
			return;
		}
		const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: left, quality: 0.7 });
		if (r.canceled) return;
		const fresh = r.assets.map((a) => a.uri).filter((u) => !photos.includes(u));
		setPhotos([...photos, ...fresh.slice(0, left)]);
		if (fresh.length > left) toast(`Only ${MAX_PHOTOS} photos can be added, the extra ones were left out`);
	};

	const snap = async () => {
		if (photos.length >= MAX_PHOTOS) return toast(`Only ${MAX_PHOTOS} photos can be added`);
		const p = await takePhoto();
		if (p) setPhotos((cur) => (cur.length < MAX_PHOTOS && !cur.includes(p.uri) ? [...cur, p.uri] : cur));
	};

	const damageOf = () => {
		const bad = dmg || missingIds.length > 0;
		return bad ? { gid, desc: dmg ? desc.trim() : "Missing accessories: " + missingText, missing: missingText, repair: dmg ? +repair || 0 : 0, replace: missingIds.length ? +repl || 0 : 0, missingIds, photos } : null;
	};

	// Sends the return to the server. Done: the sheet closes. Payment required: the payment step opens in this same sheet.
	const send = async (payments?: { amount: number; mode: string; bank: string; reference: string }[]) => {
		if (busy) return;
		setBusy(true);
		const r = await dispatch(returnGarment(b.id, gid, date, dmg, damageOf(), payments));
		setBusy(false);
		if (r.ok) {
			onClose();
			toast(g.name + " returned");
			if (r.owing && r.owing > 0.01) onOwing?.();
		} else if (r.due) {
			setDue(r.due);
			setLines([blankPayLine(String(r.due))]);
			if (payments) toast(r.error);
		} else toast(r.error);
	};

	const collect = () => {
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		if (!payForm.check()) return;
		void send(lines.map((l) => ({ amount: +l.amt, mode: l.mode, bank: l.mode === "cash" ? "" : l.bank, reference: l.ref.trim() || (l.mode === "cash" ? "" : l.bank) })));
	};

	if (due !== null) {
		return (
			<Sheet
				footer={<Stack gap={8}><Button label="Collect and complete return" block loading={busy} onPress={collect} /><Button label="Back to inspection" variant="ghost" block disabled={busy} onPress={() => setDue(null)} /></Stack>}
				visible={visible} title={"Collect payment · " + g.name} onClose={busy ? () => {} : onClose}>
				<AppText size="sm" color="muted">{g.name} is marked returned only after the late fee, damage or replacement cost and any balance are paid.</AppText>
				<Kv label="Amount due" value={money(owing)} />
				<Kv label="Entered" value={money(entered)} last />
				<PaymentLinesEditor lines={lines} onChange={setLines} remaining={Math.round((owing - entered) * 100) / 100} errors={payForm.errors} />
			</Sheet>
		);
	}

	return (
		<Sheet footer={<Button label="Confirm return" block loading={busy} onPress={confirm} />} visible={visible} title={"Inspect " + g.name} onClose={busy ? () => {} : onClose}>
			<AppText size="sm" color="muted" mono>{g.bc}</AppText>
			{groups.length ? <AppText weight="bold">Accessories issued with this garment</AppText> : null}
			<SwitchGroup>
				{groups.map((a) => <SwitchRow key={a.id} label={a.name + (a.qty > 1 ? " × " + a.qty : "") + " - missing"} value={(miss[a.id] ?? 0) > 0} onChange={(v) => toggle(a.id, v)} />)}
				<SwitchRow label="Garment is damaged" value={dmg} onChange={setDmg} />
			</SwitchGroup>
			{groups.filter((a) => a.qty > 1 && (miss[a.id] ?? 0) > 0).map((a) => (
				<SelectField key={a.id} label={`How many ${a.name} are missing`} value={String(miss[a.id])} onChange={(v) => setMiss((p) => ({ ...p, [a.id]: Math.min(a.qty, Math.max(1, Number(v) || 1)) }))} options={Array.from({ length: a.qty }, (_, i) => [String(i + 1), `${i + 1} of ${a.qty}`] as [string, string])} />
			))}
			{dmg ? (
				<>
					<TextField label="Damage description" multiline req value={desc} onChange={setDesc} error={damageForm.errors.desc} />
					<TextField label="Repair cost" keyboard="decimal-pad" value={repair} onChange={setRepair} hint="Charged to the customer for repairing this garment" />
				</>
			) : null}
			{missingIds.length ? <TextField label="Replacement cost" keyboard="decimal-pad" value={repl} onChange={setRepl} hint="Charged to the customer for the missing accessories" /> : null}
			{dmg || missingIds.length ? (
				<Stack gap={8}>
					<AppText size="sm" weight="semibold" color="muted">Photos (optional, up to {MAX_PHOTOS})</AppText>
					{photos.length ? (
						<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
							{photos.map((uri) => (
								<View key={uri}>
									<Image source={{ uri }} accessibilityLabel="Damage photo" style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.surface2 }} contentFit="cover" />
									<Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={() => setPhotos(photos.filter((x) => x !== uri))} hitSlop={8} style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.danger }}>
										<Icon name="x" size={12} color={colors.white} />
									</Pressable>
								</View>
							))}
						</View>
					) : null}
					<AppText size="xs" color="muted">{photos.length} of {MAX_PHOTOS} photos selected</AppText>
					<Button label="Take photo" icon="plus" variant="ghost" disabled={photos.length >= MAX_PHOTOS} onPress={() => void snap()} />
					<Button label="Choose from gallery" icon="plus" variant="ghost" disabled={photos.length >= MAX_PHOTOS} onPress={addPhotos} />
				</Stack>
			) : null}
		</Sheet>
	);
}
