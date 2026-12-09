import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { exportQuery } from "@/common/api/exporter";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { alterationFilters } from "@/common/utils/exportFilters";
import { useMemo, useState } from "react";
import { alterationTotal, useServerAlterations } from "../hooks/useServerAlterations";
import { alterationIds } from "@/common/api/mappers";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { useTabSwipe } from "@/common/hooks/useTabSwipe";
import { Segmented } from "@/common/components/ui/Chips";
import { AppText } from "@/common/components/ui/AppText";
import { Pill } from "@/common/components/ui/Badge";
import { FindRow, SearchFilter } from "@/common/components/ui/FindList";
import { statusOf } from "@/common/utils/status";
import { Empty } from "@/common/components/ui/Empty";
import { Icon } from "@/common/components/ui/Icon";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { PickRow } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCfg, useCustomers, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { alterationDeleteOnServer } from "@/common/api/writes";
import { setAlterationStatus } from "@/modules/bookings/store/bookingThunks";
import { altOverdue } from "@/modules/bookings/utils/bookingMath";
import { AlterationFilterSheet, alterationFilterCount, noAlterationFilters, type AlterationFilters } from "../components/AlterationFilterSheet";
import { AlterationFormSheet, type AlterationTarget } from "../components/AlterationFormSheet";
import { AlterationPickSheet } from "../components/AlterationPickSheet";
import { altLabel, groupsForStatus, narrowGroups, useAlterationGroups, type AlterationGroup } from "../utils/alterationGroups";
import { buildAlterationSheet, printAlteration } from "../utils/printAlteration";

export { useAlterationGroups } from "../utils/alterationGroups";

export default function AlterationsPage() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const garments = useGarments();
	const customers = useCustomers();
	const cfg = useCfg();
	const groups = useAlterationGroups();
	const params = useLocalSearchParams<{ tab?: string }>();
	const [tab, setTab] = useState(["pending", "in_progress", "completed"].includes(params.tab ?? "") ? params.tab! : "all");
	const swipe = useTabSwipe(["all", "pending", "in_progress", "completed"], tab, setTab);
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<AlterationFilters>(noAlterationFilters);
	const [filterSheet, setFilterSheet] = useState(false);
	const [form, setForm] = useState<{ target?: AlterationTarget } | null>(null);
	const [menu, setMenu] = useState<AlterationGroup | null>(null);
	const [pick, setPick] = useState<{ mode: "edit" | "delete" | "start"; key: string } | null>(null);
	const [del, setDel] = useState<AlterationTarget | null>(null);

	const gName = (id: string) => garments.find((g) => g.id === id)?.name ?? "";
	const gCode = (id: string) => garments.find((g) => g.id === id)?.bc ?? "";
	const branches = useAppSelector((s) => s.branches.branches);
	const staffList = useAppSelector((s) => s.staff.staff);
	const branchName = (id: string) => branches.find((x) => x.id === id)?.name ?? "";
	const cName = (id: string) => customers.find((c) => c.id === id)?.name ?? "";

	// The website's own alteration list under the same search and filters. Its rows decide which alterations exist and what each tab
	// counts, so the phone can never show a different total from the website. Until it loads (or if it fails) the local test is used.
	const tailorId = filters.tailor ? staffList.find((m) => m.name === filters.tailor)?.id : "";
	const server = useServerAlterations({ search: q.trim(), assigned_staff_id: tailorId, branch_id: filters.branch, from_date: filters.from, to_date: filters.to });
	const srv = server.rows ? { status: server.rows } : null;

	const filtered = useMemo(() => {
		const text = q.trim().toLowerCase();
		return narrowGroups(groups, (g, a) => {
			if (srv) {
				const i = g.list.indexOf(a);
				const id = alterationIds.get(`${g.b.id}|${g.it.gid}|${g.at[i]}`);
				return id !== undefined && srv.status.has(Number(id));
			}
			if (filters.tailor && a.tailor !== filters.tailor) return false;
			if (filters.branch && g.b.branch !== filters.branch) return false;
			if (filters.from && (!a.due || a.due < filters.from)) return false;
			if (filters.to && (!a.due || a.due > filters.to)) return false;
			if (!text) return true;
			const hay = [g.b.id, cName(g.b.cust), gName(g.it.gid), gCode(g.it.gid), a.loc, a.req, a.desc, a.tailor].join(" ").toLowerCase();
			return text.split(/\s+/).every((w) => hay.includes(w));
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [groups, q, filters, garments, customers, srv]);

	const rows = useMemo(() => groupsForStatus(filtered, tab), [filtered, tab]);
	// Tab numbers are the website's own (the server's counts); blank until the server answers, never a number worked out on the phone.
	const count = (s: string) => alterationTotal(server, s);

	// One plain list, no status sections: "All" shows every alteration, and each row carries its own status. The status tabs narrow it.
	// Work still to do comes first (soonest due date first), finished work after it.
	// One row per garment of a booking, like the website: its alterations in the tab's status are listed together, e.g. "HMM, OKK".
	const listRows = useMemo(() => {
		const rank = { pending: 0, in_progress: 0, completed: 1 } as const;
		return [...rows].sort((a, b) => rank[a.status] - rank[b.status] || (a.expected || "9999").localeCompare(b.expected || "9999") || a.key.localeCompare(b.key));
	}, [rows]);

	const run = (g: AlterationGroup, index: number, to: "in_progress" | "completed") => toast(dispatch(setAlterationStatus(g.b.id, g.it.gid, index, to)));
	const nFilters = alterationFilterCount(filters);
	const picked = pick ? listRows.find((g) => g.key === pick.key) ?? null : null;

	// The sheet and the PDF carry exactly the alterations the tab shows, with each one's own status.
	// A row's Print is the website's alteration sheet for its booking: every garment of the booking that has alterations.
	const printSheet = (g: AlterationGroup) => {
		const c = customers.find((x) => x.id === g.b.cust);
		const sheet = buildAlterationSheet(g.b, { company: cfg.company, branch: branches.find((x) => x.id === g.b.branch), customer: c?.name ?? "", phone: c?.phone ?? "", garmentOf: (id) => ({ name: gName(id), code: gCode(id) }) });
		printAlteration(sheet).catch(() => toast("Could not open the print dialog"));
	};

	const openDetail = (g: AlterationGroup) => router.push({ pathname: "/alteration/[id]", params: { id: `${g.b.id}:${g.it.gid}` } });
	const confirmDelete = () => {
		if (!del) return;
		void alterationDeleteOnServer(del.bid, del.gid, del.index);
		setDel(null);
	};
	const delGroup = del ? groups.find((g) => g.key === `${del.bid}:${del.gid}`) : undefined;
	const delLabel = delGroup && del ? altLabel(delGroup.list[del.index] ?? delGroup.list[0]) : "";

	return (
		<>
			<Screen swipe={swipe}
				title="Alterations"
				right={<ExportAction path="/alteration" name="alterations" title="Download alterations" query={exportQuery({ search: q.trim(), status: tab === "all" ? "" : tab, assigned_staff_id: filters.tailor ? staffList.find((m) => m.name === filters.tailor)?.id : "", branch_id: filters.branch, from_date: filters.from, to_date: filters.to, filters: alterationFilters({ tab, search: q.trim(), tailor: filters.tailor, branch: filters.branch ? branchName(filters.branch) : "", from: filters.from, to: filters.to }) })} />}
				fab={{ label: "New alteration", onPress: () => setForm({}) }}
				list={{
					data: listRows,
					keyOf: (g) => g.key,
					joined: true,
					render: (g) => {
						const overdue = g.list.some(altOverdue);
						const tailors = [...new Set(g.list.map((x) => x.tailor).filter(Boolean))].join(", ") || "-";
						return (
							<FindRow
								icon="scissors"
								title={g.list.length > 1 ? [...new Set(g.list.map((a) => a.loc || altLabel(a)))].join(", ") : altLabel(g.list[0])}
								sub={
									<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
										<Pill label={statusOf(g.status)[0]} color={statusOf(g.status)[1]} />
										<AppText size="sm" color="muted" numberOfLines={2} style={{ flex: 1 }}>{`${gName(g.it.gid)} · ${g.b.id} · ${cName(g.b.cust)}${branchName(g.b.branch) ? " · " + branchName(g.b.branch) : ""}`}</AppText>
									</View>
								}
								value={overdue ? "Overdue" : "Due " + dfmt(g.expected)}
								valueSub={"Tailor " + tailors}
								onPress={() => openDetail(g)}
								right={
									<Pressable accessibilityRole="button" accessibilityLabel="More actions" hitSlop={8} onPress={() => setMenu(g)} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
										<Icon name="dots" size={16} color={colors.muted} />
									</Pressable>
								}
							/>
						);
					},
					empty: <Empty text="No alterations found" />
				}}
			>
				<Segmented value={tab} onChange={setTab} options={[["all", "All", count("all")], ["pending", "Pending", count("pending")], ["in_progress", "In progress", count("in_progress")], ["completed", "Completed", count("completed")]]} />
				<SearchFilter value={q} onChange={setQ} placeholder="Work, garment or tailor" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
			</Screen>

			<AlterationFilterSheet visible={filterSheet} value={filters} onClose={() => setFilterSheet(false)} onApply={setFilters} />
			<AlterationFormSheet visible={!!form} target={form?.target} onClose={() => setForm(null)} />

			<Sheet visible={!!menu && !pick} title={menu ? gName(menu.it.gid) : ""} onClose={() => setMenu(null)}>
				{menu ? (
					<>
						{menu.list.some((a) => a.status === "pending") ? <PickRow title="Start work" leading={<Icon name="scissors" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); const open = g.list.map((a, i) => (a.status === "pending" ? g.at[i] : -1)).filter((i) => i >= 0); if (open.length === 1) run(g, open[0], "in_progress"); else setPick({ mode: "start", key: g.key }); }} /> : null}
						{menu.list.filter((a) => a.status !== "completed").length === 1 ? <PickRow title="Mark completed" leading={<Icon name="check" size={16} color={colors.success} />} onPress={() => { const g = menu; setMenu(null); run(g, g.at[g.list.findIndex((a) => a.status !== "completed")], "completed"); }} /> : null}
						<PickRow title="Open" leading={<Icon name="chevron" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); openDetail(g); }} />
						<PickRow title="Print" leading={<Icon name="receipt" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); printSheet(g); }} />
						{menu.list.some((a) => a.status !== "completed") ? <PickRow title="Edit" leading={<Icon name="edit" size={16} color={colors.text} />} onPress={() => { const g = menu; setMenu(null); if (g.list.length === 1) setForm({ target: { bid: g.b.id, gid: g.it.gid, index: g.at[0] } }); else setPick({ mode: "edit", key: g.key }); }} /> : null}
						{menu.list.some((a) => a.status === "pending") ? <PickRow title="Delete" leading={<Icon name="x" size={16} color={colors.danger} />} onPress={() => { const g = menu; setMenu(null); if (g.list.length === 1) setDel({ bid: g.b.id, gid: g.it.gid, index: g.at[0] }); else setPick({ mode: "delete", key: g.key }); }} /> : null}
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
					else if (pick.mode === "start") run(picked, i, "in_progress");
					else setDel(t);
				}}
			/>
			<ConfirmSheet visible={!!del} title="Delete alteration" text={`Delete the pending alteration "${delLabel}"?`} label="Delete" onClose={() => setDel(null)} onConfirm={confirmDelete} />
		</>
	);
}
