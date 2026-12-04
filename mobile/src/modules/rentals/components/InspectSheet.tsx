import { useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { SelectField, SwitchGroup, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { Stack } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { takePhoto } from "@/common/utils/photoPicker";
import { useAppDispatch } from "@/store/hooks";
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
}

const MAX_PHOTOS = 5;

// Receiving one garment back: which accessories are missing (and how many of them), whether it is damaged, what that
// costs, and photos of the damage. Nothing is charged for a garment that comes back whole.
export function InspectSheet({ booking: b, gid, date, visible, onClose }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const g = useGarments().find((x) => x.id === gid);
	const [miss, setMiss] = useState<Record<string, number>>({});
	const [dmg, setDmg] = useState(false);
	const [desc, setDesc] = useState("");
	const [repair, setRepair] = useState("");
	const [repl, setRepl] = useState("");
	const [photos, setPhotos] = useState<string[]>([]);
	const [err, setErr] = useState("");
	useOnOpen(visible, () => { setMiss({}); setDmg(false); setDesc(""); setRepair(""); setRepl(""); setPhotos([]); setErr(""); });
	const it = b.items.find((i) => i.gid === gid);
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

	const confirm = () => {
		const bad = dmg || missingIds.length > 0;
		if (dmg && !desc.trim()) return setErr("Describe the damage");
		setErr("");
		const damage = bad ? { gid, desc: dmg ? desc.trim() : "Missing accessories: " + missingText, missing: missingText, repair: dmg ? +repair || 0 : 0, replace: missingIds.length ? +repl || 0 : 0, missingIds, photos } : null;
		dispatch(returnGarment(b.id, gid, date, dmg, damage));
		onClose();
		toast(g.name + " returned");
	};

	return (
		<Sheet footer={<Button label="Confirm return" block onPress={confirm} />} visible={visible} title={"Inspect " + g.name} onClose={onClose}>
			<AppText size="sm" color="muted" mono>{g.bc}</AppText>
			{groups.length ? <AppText weight="bold">Accessories issued with this garment</AppText> : null}
			<SwitchGroup>
				{groups.map((a) => <SwitchRow key={a.id} label={a.name + (a.qty > 1 ? " × " + a.qty : "") + " - missing"} value={(miss[a.id] ?? 0) > 0} onChange={(v) => toggle(a.id, v)} />)}
				<SwitchRow label="Garment is damaged" value={dmg} onChange={(v) => { setDmg(v); setErr(""); }} />
			</SwitchGroup>
			{groups.filter((a) => a.qty > 1 && (miss[a.id] ?? 0) > 0).map((a) => (
				<SelectField key={a.id} label={`How many ${a.name} are missing`} value={String(miss[a.id])} onChange={(v) => setMiss((p) => ({ ...p, [a.id]: Math.min(a.qty, Math.max(1, Number(v) || 1)) }))} options={Array.from({ length: a.qty }, (_, i) => [String(i + 1), `${i + 1} of ${a.qty}`] as [string, string])} />
			))}
			{dmg ? (
				<>
					<TextField label="Damage description" multiline req value={desc} onChange={(v) => { setDesc(v); setErr(""); }} error={err} />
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
