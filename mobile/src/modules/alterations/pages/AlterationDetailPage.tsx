import { useAppDispatch } from "@/store/hooks";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Icon } from "@/common/components/ui/Icon";
import { KvList } from "@/common/components/ui/Kv";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { PickRow } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useAppSelector } from "@/store/hooks";
import { useBooking, useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { alterationDeleteOnServer } from "@/common/api/writes";
import { setAlterationStatus } from "@/modules/bookings/store/bookingThunks";
import { altGroupStatus, altOverdue, itemAlts } from "@/modules/bookings/utils/bookingMath";
import { AlterationFormSheet, type AlterationTarget } from "../components/AlterationFormSheet";
import { altLabel } from "../utils/alterationGroups";
import { alterationSheetPdf, buildAlterationSheet, printAlteration } from "../utils/printAlteration";

// "2026-11-23 11:05" -> "23 Nov 2026, 11:05"
const stamp = (s: string) => {
	const [d, t] = s.split(" ");
	return dfmt(d) + (t ? ", " + t : "");
};

// One garment's alterations: the details, each piece of work with its own edit / start / complete / delete, and the history of
// every change of status. The id is "booking:garment".
export default function AlterationDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const [bid, gid] = (id ?? ":").split(":");
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const b = useBooking(bid);
	const garments = useGarments();
	const customers = useCustomers();
	const cfg = useCfg();
	const branches = useAppSelector((s) => s.branches.branches);
	const [form, setForm] = useState<AlterationTarget | null>(null);
	const [del, setDel] = useState<number | null>(null);
	const [menu, setMenu] = useState(false);
	const [saving, setSaving] = useState(false);

	const it = b?.items.find((i) => i.gid === gid);
	const list = it ? itemAlts(it) : [];
	if (!b || !it || !list.length) return <Screen title="Alteration"><Empty text="Alteration not found" /></Screen>;

	const g = garments.find((x) => x.id === gid);
	const c = customers.find((x) => x.id === b.cust);
	const status = altGroupStatus(list);
	const several = list.length > 1;
	const first = list[0];
	const open = list.filter((a) => a.status !== "completed");
	const tailors = [...new Set(list.map((a) => a.tailor).filter(Boolean))].join(", ") || "-";
	const dues = (open.length ? open : list).map((a) => a.due).filter(Boolean).sort();
	const expected = dues[dues.length - 1] ?? "";
	const overdue = list.some(altOverdue);
	// Shown only once every alteration on the garment is done (the latest finish), never while some are still open.
	const done = status === "completed" ? list.map((a) => a.completedAt).filter(Boolean).sort().pop() : undefined;
	const history = list
		.flatMap((a, i) => (a.history ?? []).map((h) => ({ h, who: several ? `Alteration ${i + 1}` : "" })))
		.sort((x, y) => (x.h[2] < y.h[2] ? 1 : -1));
	const at = (index: number): AlterationTarget => ({ bid: b.id, gid, index });
	const run = (index: number, to: "in_progress" | "completed") => toast(dispatch(setAlterationStatus(b.id, gid, index, to)));
	const remove = () => {
		if (del === null) return;
		const last = list.length === 1;
		const index = del;
		setDel(null);
		void alterationDeleteOnServer(b.id, gid, index).then((r) => { if (r !== undefined && last) router.back(); });
	};
	// The same page the website prints: the whole booking, every garment that has alterations.
	const sheet = () => buildAlterationSheet(b, { company: cfg.company, branch: branches.find((x) => x.id === b.branch), customer: c?.name ?? "", phone: c?.phone ?? "", garmentOf: (id) => { const x = garments.find((y) => y.id === id); return { name: x?.name ?? "", code: x?.bc ?? "" }; } });
	const print = () => {
		printAlteration(sheet()).catch(() => toast("Could not open the print dialog"));
	};
	const download = () => {
		if (saving) return;
		setSaving(true);
		alterationSheetPdf(sheet())
			.then((how) => { if (how === "saved") toast("Alteration PDF saved to your device"); })
			.catch((e) => toast(e instanceof Error && e.message ? e.message : "Could not create the PDF"))
			.finally(() => setSaving(false));
	};
	const editable = open.length > 0;
	const deletable = list.some((a) => a.status === "pending");

	return (
		<>
			<Screen title={`Alteration ${b.id}`} right={<HeaderAction icon="dots" label="Alteration actions" onPress={() => setMenu(true)} />}>
				<Card>
					<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
						<View style={{ flex: 1 }}>
							<AppText size="lg" weight="bold">{g?.name}</AppText>
							<AppText size="sm" color="muted">{g?.bc}{several ? ` · ${list.length} alterations` : " · " + first.loc}</AppText>
						</View>
						<Badge status={status} />
					</View>
				</Card>

				<Card collapsible title="Details">
					<KvList rows={[
						["Booking", (
							<Pressable key="b" onPress={() => router.push({ pathname: "/booking/[id]", params: { id: b.id } })}>
								<AppText weight="semibold" style={{ color: colors.accent }}>{b.id}</AppText>
							</Pressable>
						)],
						["Customer", `${c?.name ?? ""}\n${c?.phone ?? ""}`],
						["Garment", `${g?.name ?? ""} ${g?.bc ?? ""}`],
						...(several ? [] : [["Location", first.loc], ["Requirement", first.req || "-"], ["Description", first.desc || "-"]] as [string, string][]),
						["Assigned tailor", tailors],
						["Expected completion", dfmt(expected) + (overdue ? " (Overdue)" : "")],
						["Pickup date", dfmt(b.pickup)],
						...(done ? [["Completed", stamp(done)] as [string, string]] : [])
					]} />
				</Card>

				{several ? (
					<Card collapsible title={`Alterations on this garment (${list.length})`}>
						{list.map((a, i) => (
							<View key={i} style={{ paddingVertical: 12, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: colors.border, gap: 4 }}>
								<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
									<AppText weight="bold" style={{ flex: 1 }}>{i + 1}. {altLabel(a)}</AppText>
									<Badge status={a.status} />
								</View>
								{a.desc ? <AppText size="sm" color="muted">{a.desc}</AppText> : null}
								<AppText size="sm" color="muted">Tailor: {a.tailor || "-"}</AppText>
								<AppText size="sm" color={altOverdue(a) ? "danger" : "muted"}>Expected: {dfmt(a.due)}{altOverdue(a) ? " (Overdue)" : ""}</AppText>
								{a.completedAt ? <AppText size="sm" color="muted">Completed: {stamp(a.completedAt)}</AppText> : null}
								{a.status !== "completed" ? (
									<View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
										<Button label="Edit" size="sm" variant="ghost" flex={1} onPress={() => setForm(at(i))} />
										{a.status === "pending" ? <Button label="Start work" size="sm" variant="ghost" flex={1} onPress={() => run(i, "in_progress")} /> : null}
										<Button label="Complete" size="sm" flex={1} onPress={() => run(i, "completed")} />
									</View>
								) : null}
							</View>
						))}
					</Card>
				) : first.status !== "completed" ? (
					<Card collapsible title="Update status">
						<View style={{ gap: 12 }}>
							{first.status === "pending" ? <Button label="Start work" block onPress={() => run(0, "in_progress")} /> : null}
							<Button label="Mark completed" variant={first.status === "pending" ? "ghost" : "solid"} block onPress={() => run(0, "completed")} />
						</View>
					</Card>
				) : null}

				<View style={{ gap: 12, marginTop: 16, marginBottom: 16 }}>
					<Button label="Print alteration" icon="receipt" variant="ghost" block onPress={print} />
					<Button label="Download PDF" icon="download" variant="ghost" block loading={saving} disabled={saving} onPress={download} />
				</View>

				<Card collapsible title="History">
					{history.length ? (
						<View>
							{history.map(({ h, who }, i) => (
								<View key={i} style={{ flexDirection: "row", gap: 12 }}>
									<View style={{ width: 10, alignItems: "center" }}>
										<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, marginTop: 5 }} />
										{i < history.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: colors.border, marginTop: 2 }} /> : null}
									</View>
									<View style={{ flex: 1, paddingBottom: i < history.length - 1 ? 16 : 0 }}>
										<AppText>{h[0] ? titleCase(h[0].replace(/_/g, " ")) + " to " : ""}<AppText weight="bold">{titleCase(h[1].replace(/_/g, " "))}</AppText></AppText>
										<AppText size="xs" color="muted">{who ? who + " · " : ""}{h[3] || "System"} - {stamp(h[2])}</AppText>
									</View>
								</View>
							))}
						</View>
					) : (
						<AppText color="muted">No status changes yet.</AppText>
					)}
				</Card>
			</Screen>

			<Sheet visible={menu} title="Alteration" onClose={() => setMenu(false)}>
				<PickRow title="Print alteration" leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { setMenu(false); print(); }} />
				<PickRow title="Open booking" leading={<Icon name="chevron" size={16} color={colors.text} />} onPress={() => { setMenu(false); router.push({ pathname: "/booking/[id]", params: { id: b.id } }); }} />
				{editable && !several ? <PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => { setMenu(false); setForm(at(0)); }} /> : null}
				{deletable && !several ? <PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => { setMenu(false); setDel(0); }} /> : null}
				{several && deletable ? list.map((a, i) => (a.status === "pending" ? <PickRow key={i} title={`Delete alteration ${i + 1}`} subtitle={altLabel(a)} leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => { setMenu(false); setDel(i); }} /> : null)) : null}
			</Sheet>

			<AlterationFormSheet visible={!!form} target={form ?? undefined} onClose={() => setForm(null)} />
			<ConfirmSheet visible={del !== null} title="Delete alteration" text={del !== null && list[del] ? `Delete the pending alteration "${altLabel(list[del])}"?` : ""} label="Delete" onClose={() => setDel(null)} onConfirm={remove} />
		</>
	);
}
