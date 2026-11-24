import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { DateField, SelectField } from "@/common/components/ui/Fields";
import { Icon } from "@/common/components/ui/Icon";
import { PickRow, Row, Stack, Swatch } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { TODAY } from "@/common/config/appConfig";
import { useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import type { BookingDraft } from "../../types/booking.types";
import { CameraScanner } from "./CameraScanner";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
}

export function GarmentsStep({ draft, set }: Props) {
	const { colors } = useTheme();
	const garments = useGarments();
	const staff = useSalesStaff();
	const branches = useAppSelector((s) => s.branches.branches);
	const [q, setQ] = useState("");
	const [scan, setScan] = useState(false);

	const g = (id: string) => garments.find((x) => x.id === id)!;
	const avail = garments.filter((x) => x.branch === draft.branch && x.status === "available" && !draft.items.some((i) => i.gid === x.id) && (x.name + x.bc + x.color).toLowerCase().includes(q.toLowerCase()));
	const add = (gid: string) => { set("items", [...draft.items, { gid, acc: [], alt: { on: false, loc: "", req: "", desc: "", tailor: "", due: "" } }]); setQ(""); };
	const onScanned = (code: string) => {
		setScan(false);
		const hit = garments.find((x) => x.bc === code.toUpperCase() && x.branch === draft.branch && x.status === "available");
		if (!hit) return toast("No available garment with that barcode in this branch");
		if (draft.items.some((i) => i.gid === hit.id)) return toast("Already added");
		add(hit.id);
		toast(hit.name + " added");
	};

	return (
		<>
			<Card title="Find garment">
				<Stack>
					<SelectField label="Branch" req value={draft.branch} onChange={(v) => set("branch", v)} options={branches.map((b) => [b.id, b.name])} disabled={draft.items.length > 0} />
					<SelectField label="Sales person" req value={draft.staff} onChange={(v) => set("staff", v)} options={staff.map((s) => [s.name, s.name])} placeholder="Select sales person" />
					<DateField label="Pickup date" req min={TODAY} value={draft.pickup} onChange={(v) => set("pickup", v)} />
					<DateField label="Pickup time" mode="time" value={draft.ptime} onChange={(v) => set("ptime", v)} />
					<DateField label="Return date" req min={draft.pickup} value={draft.ret} onChange={(v) => set("ret", v)} />
					<Row>
						<SearchBox flat value={q} onChangeText={setQ} placeholder="Type barcode or name" />
						<Button icon="scan" variant="ghost" square accessibilityLabel="Scan barcode" onPress={() => setScan(true)} />
					</Row>
					<Stack gap={8}>
						{avail.length ? avail.map((x) => (
							<PickRow key={x.id} title={x.name} subtitle={`${x.bc} · ${x.size} · ${x.color}`} leading={<Swatch hex={x.hex} size={36} />} right={<AppText weight="bold">{money(x.rent)}</AppText>} onPress={() => add(x.id)} />
						)) : <AppText size="sm" color="muted">No available garments match in this branch.</AppText>}
					</Stack>
				</Stack>
			</Card>

			<Card title={`Selected garments (${draft.items.length})`}>
				{draft.items.length ? draft.items.map((it, i) => {
					const gm = g(it.gid);
					return (
						<View key={it.gid} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<Row>
								<View style={{ flex: 1 }}>
									<AppText weight="bold">{gm.name}</AppText>
									<AppText size="sm" color="muted">{gm.bc} · {gm.size} · {money(gm.rent)}</AppText>
								</View>
								<Pressable accessibilityLabel="Remove" accessibilityRole="button" onPress={() => set("items", draft.items.filter((_, k) => k !== i))} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
									<Icon name="x" size={16} color={colors.text} />
								</Pressable>
							</Row>
							{gm.acc.length ? (
								<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 6 }}>
									{gm.acc.map((a) => {
										const on = it.acc.includes(a.id);
										return (
											<Pressable key={a.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set("items", draft.items.map((x, k) => (k === i ? { ...x, acc: on ? x.acc.filter((y) => y !== a.id) : [...x.acc, a.id] } : x)))} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface, justifyContent: "center" }}>
												<AppText size="md" weight="semibold" style={{ color: on ? colors.onPrimary : colors.muted }}>{a.name} {money(a.price)}</AppText>
											</Pressable>
										);
									})}
								</ScrollView>
							) : null}
						</View>
					);
				}) : <AppText color="muted">No garments added yet.</AppText>}
			</Card>
			<CameraScanner visible={scan} onClose={() => setScan(false)} onScanned={onScanned} />
		</>
	);
}
