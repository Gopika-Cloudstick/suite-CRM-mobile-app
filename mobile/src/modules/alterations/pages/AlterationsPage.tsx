import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { ChipRow, Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { Kpi, PickRow } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { alterationDeleted } from "@/modules/bookings/store/bookingSlice";
import { setAlterationStatus } from "@/modules/bookings/store/bookingThunks";
import { altOverdue } from "@/modules/bookings/utils/bookingMath";
import { AlterationFilterSheet, alterationFilterCount, noAlterationFilters, type AlterationFilters } from "../components/AlterationFilterSheet";
import { AlterationFormSheet, type AlterationTarget } from "../components/AlterationFormSheet";
import { AlterationPickSheet } from "../components/AlterationPickSheet";
import { altLabel, useAlterationGroups, type AlterationGroup } from "../utils/alterationGroups";

export { useAlterationGroups } from "../utils/alterationGroups";

export default function AlterationsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const user = useAppSelector((s) => s.settings.user);
	const garments = useGarments();
	const customers = useCustomers();
	const groups = useAlterationGroups();
	const [tab, setTab] = useState("all");
	const swipe = useTabSwipe(["all", "pending", "in_progress", "completed"], tab, setTab);
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<AlterationFilters>(noAlterationFilters);
	const [filterSheet, setFilterSheet] = useState(false);
	const [form, setForm] = useState<{ target?: AlterationTarget } | null>(null);
	const [menu, setMenu] = useState<AlterationGroup | null>(null);
	const [pick, setPick] = useState<{ mode: "edit" | "delete"; key: string } | null>(null);
	const [del, setDel] = useState<AlterationTarget | null>(null);

	const gName = (id: string) => garments.find((g) => g.id === id)?.name ?? "";
	const gCode = (id: string) => garments.find((g) => g.id === id)?.bc ?? "";
	const cName = (id: string) => customers.find((c) => c.id === id)?.name ?? "";

	const all = useMemo(() => groups.flatMap((g) => g.list), [groups]);
	const count = (s: string) => all.filter((a) => a.status === s).length;

	const rows = useMemo(() => {
		const text = q.trim().toLowerCase();
		return groups.filter((g) => {
			if (tab !== "all" && g.status !== tab) return false;
			if (filters.tailor && !g.list.some((a) => a.tailor === filters.tailor)) return false;
			if (filters.branch && g.b.branch !== filters.branch) return false;
			if (filters.from && (!g.expected || g.expected < filters.from)) return false;
			if (filters.to && (!g.expected || g.expected > filters.to)) return false;
			if (!text) return true;
			const hay = [g.b.id, cName(g.b.cust), gName(g.it.gid), gCode(g.it.gid), ...g.list.flatMap((a) => [a.loc, a.req, a.desc, a.tailor])].join(" ").toLowerCase();
			return text.split(/\s+/).every((w) => hay.includes(w));
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [groups, tab, q, filters, garments, customers]);

	const run = (g: AlterationGroup, index: number, to: "in_progress" | "completed") => toast(dispatch(setAlterationStatus(g.b.id, g.it.gid, index, to)));
	const nFilters = alterationFilterCount(filters);
	const picked = pick ? groups.find((g) => g.key === pick.key) ?? null : null;

	const openDetail = (g: AlterationGroup) => router.push({ pathname: "/alteration/[id]", params: { id: g.key } });
	const confirmDelete = () => {
		if (!del) return;
		dispatch(alterationDeleted({ id: del.bid, gid: del.gid, index: del.index, by: user }));
		setDel(null);
		toast("Alteration deleted");
	};
	const delGroup = del ? groups.find((g) => g.key === `${del.bid}:${del.gid}`) : undefined;
	const delLabel = delGroup && del ? altLabel(delGroup.list[del.index] ?? delGroup.list[0]) : "";

	const kpis = [
		<Kpi key="t" fixedWidth label="Total alterations" value={all.length} hint="All statuses" />,
		<Kpi key="p" fixedWidth label="Pending" value={count("pending")} color="warning" hint="Not started yet" />,
		<Kpi key="i" fixedWidth label="In progress" value={count("in_progress")} hint="Tailor is working" />,
		<Kpi key="c" fixedWidth label="Completed" value={count("completed")} color="success" hint="Finished" />
	];

	return (
		<>
			<Screen swipe={swipe}
				title="Alterations"
				fab={{ label: "New alteration", onPress: () => setForm({}) }}
				list={{
					data: rows,
					keyOf: (g) => g.key,
					render: (g) => {
						const overdue = g.list.some(altOverdue);
						const tailors = [...new Set(g.list.map((a) => a.tailor).filter(Boolean))].join(", ") || "-";
						const hasPending = g.list.some((a) => a.status === "pending");
						const open = g.list.map((a, i) => ({ a, i })).filter((x) => x.a.status !== "completed");
						return (
							<Card style={{ marginTop: 0, gap: 8 }}>
								<Pressable accessibilityRole="button" onPress={() => openDetail(g)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
									<View style={{ flex: 1 }}>
										<AppText weight="bold">{gName(g.it.gid)}</AppText>
										<AppText size="sm" color="muted" mono>{gCode(g.it.gid)}</AppText>
										<AppText size="sm" color="muted">{g.b.id} · {cName(g.b.cust)}</AppText>
									</View>
									<Badge status={g.status} />
									<Pressable accessibilityRole="button" accessibilityLabel="More actions" hitSlop={8} onPress={() => setMenu(g)} style={{ padding: 4 }}>
										<Icon name="dots" size={18} color={colors.muted} />
									</Pressable>
								</Pressable>
								{g.list.length > 1 ? <AppText size="sm" color="muted">{g.list.length} alterations</AppText> : null}
								{g.list.map((a, i) => (
									<View key={i}>
										<AppText size="sm" weight="semibold">{altLabel(a)}</AppText>
										{a.desc ? <AppText size="sm" color="muted">{a.desc}</AppText> : null}
									</View>
								))}
								<View style={{ flexDirection: "row", gap: 8, justifyContent: "space-between" }}>
									<AppText size="sm" color="muted" style={{ flex: 1 }} numberOfLines={1}>Tailor {tailors}</AppText>
									<AppText size="sm" weight={overdue ? "bold" : "regular"} color={overdue ? "danger" : "muted"}>Expected {dfmt(g.expected)}{overdue ? " (Overdue)" : ""}</AppText>
								</View>
								{g.status !== "completed" ? (
									<View style={{ flexDirection: "row", gap: spacing.s2 }}>
										{hasPending ? <Button label="Start work" variant="ghost" size="sm" flex={1} onPress={() => run(g, 0, "in_progress")} /> : null}
										<Button label={open.length > 1 ? "Open to complete" : "Mark completed"} size="sm" flex={1} onPress={() => (open.length > 1 ? openDetail(g) : run(g, open[0].i, "completed"))} />
									</View>
								) : null}
							</Card>
						);
					},
					empty: <Empty text="No alterations found" />
				}}
			>
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.screenX, marginBottom: spacing.s3 }} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: spacing.screenX }}>{kpis}</ScrollView>
				<Segmented value={tab} onChange={setTab} options={[["all", "All", all.length], ["pending", "Pending", count("pending")], ["in_progress", "In progress", count("in_progress")], ["completed", "Completed", count("completed")]]} />
				<SearchBox value={q} onChangeText={setQ} placeholder="Booking, garment, barcode or location" />
				<View style={{ marginTop: spacing.s3, marginBottom: spacing.s3, flexDirection: "row", alignItems: "center", gap: spacing.s2 }}>
					<ChipRow options={[["f", nFilters ? `Filters (${nFilters})` : "Filters"]]} value={nFilters ? "f" : ""} onChange={() => setFilterSheet(true)} bleed={false} />
					<AppText size="sm" color="muted">{rows.length} {rows.length === 1 ? "garment" : "garments"}</AppText>
				</View>
			</Screen>

			<AlterationFilterSheet visible={filterSheet} value={filters} onClose={() => setFilterSheet(false)} onApply={setFilters} />
			<AlterationFormSheet visible={!!form} target={form?.target} onClose={() => setForm(null)} />

			<Sheet visible={!!menu && !pick} title={menu ? gName(menu.it.gid) : ""} onClose={() => setMenu(null)}>
				{menu ? (
					<>
						<PickRow title="Open" leading={<Icon name="chevron" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); openDetail(g); }} />
						<PickRow title="Print" leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { setMenu(null); toast("Printing is not available in the demo build"); }} />
						{menu.list.some((a) => a.status !== "completed") ? <PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); if (g.list.length === 1) setForm({ target: { bid: g.b.id, gid: g.it.gid, index: 0 } }); else setPick({ mode: "edit", key: g.key }); }} /> : null}
						{menu.list.some((a) => a.status === "pending") ? <PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => { const g = menu; setMenu(null); if (g.list.length === 1) setDel({ bid: g.b.id, gid: g.it.gid, index: 0 }); else setPick({ mode: "delete", key: g.key }); }} /> : null}
					</>
				) : null}
			</Sheet>

			<AlterationPickSheet
				mode={pick?.mode ?? "edit"}
				group={picked}
				onClose={() => setPick(null)}
				onPick={(i) => {
					if (!picked || !pick) return;
					const t = { bid: picked.b.id, gid: picked.it.gid, index: i };
					setPick(null);
					if (pick.mode === "edit") setForm({ target: t });
					else setDel(t);
				}}
			/>
			<ConfirmSheet visible={!!del} title="Delete alteration" text={`Delete the pending alteration "${delLabel}"?`} label="Delete" onClose={() => setDel(null)} onConfirm={confirmDelete} />
		</>
	);
}
