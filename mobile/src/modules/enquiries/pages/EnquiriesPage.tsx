import { useCallback, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAllBookings, useBranchStaff, useCan, useGarments, useInScope, useScope } from "@/common/hooks/useLookups";

import { Screen } from "@/common/components/layout/Screen";
import { Badge } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { ExportAction } from "@/common/components/ui/ExportAction";
import { exportQuery } from "@/common/api/exporter";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchFilter } from "@/common/components/ui/FindList";
import { StatTiles } from "@/common/components/ui/Pipeline";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { EnquiryFilterSheet, NO_ENQUIRY_FILTERS, enquiryFiltersActive, type EnquiryFilters } from "../components/EnquiryFilterSheet";
import { EnquiryFormSheet } from "../components/EnquiryFormSheet";
import { EnquirySheet } from "../components/EnquirySheet";
import { FollowUpSheet } from "../components/FollowUpSheet";
import { availabilityOf } from "../utils/availability";
import { enquiryDeleteOnServer } from "@/common/api/writes";
import type { Enquiry } from "../types/enquiry.types";

export default function EnquiriesPage() {
	const allEnquiries = useAppSelector((s) => s.enquiries.enquiries);
	const inBranch = useInScope();
	const scope = useScope();
	const can = useCan();
	const garments = useGarments();
	const allBookings = useAllBookings();
	const buffer = useAppSelector((s) => s.settings.bufferDays);
	const branches = useAppSelector((s) => s.branches.branches);
	const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "";
	const canChange = can("Enquiry", "change");
	const enquiries = allEnquiries.filter((e) => inBranch(e.branch));
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<EnquiryFilters>(NO_ENQUIRY_FILTERS);
	const status = filters.status;
	const [filterOpen, setFilterOpen] = useState(false);
	const [form, setForm] = useState(false);
	const [editing, setEditing] = useState<Enquiry | null>(null);
	const [following, setFollowing] = useState<Enquiry | null>(null);
	const [deleting, setDeleting] = useState<Enquiry | null>(null);
	const [open, setOpen] = useState("");

	// Every active staff member the person may see (the chosen branch only, when one is picked; people with no branch, such as the super admin,
	// always), plus anyone who already handled an enquiry here (so a staff member who has since left can still be filtered on).
	const staffList = useAppSelector((s) => s.staff.staff);
	// A function of the branch picked in the sheet (not the applied one), so the list follows the branch as it is chosen.
	const allBranchStaff = useBranchStaff();
	const staffFor = useCallback((branch: string) => {
		const names = new Set<string>((branch ? staffList.filter((m) => m.active && m.name && m.branch === branch) : allBranchStaff).map((m) => m.name));
		for (const e of enquiries) if (e.by && (branch ? e.branch === branch : inBranch(e.branch))) names.add(e.by);
		return [...names].sort((a, b) => a.localeCompare(b));
	}, [staffList, allBranchStaff, enquiries, inBranch]);
	const rows = enquiries.filter((e) =>
		(!status || e.status === status)
		&& (e.name + e.phone + e.code + e.subject + e.cat).toLowerCase().includes(q.toLowerCase())
		&& (!filters.from || (e.received && e.received >= filters.from))
		&& (!filters.to || (e.received && e.received <= filters.to))
		&& (!filters.staff || e.by === filters.staff)
		&& (!filters.branch || e.branch === filters.branch));
	const filtered = enquiryFiltersActive(filters);
	// The download carries the same filters as the list. The server filters by staff id; the phone keeps the name.
	const staffId = filters.staff ? staffList.find((s) => s.name === filters.staff)?.id : undefined;
	const exportFilters = [q.trim() && "Search: " + q.trim(), status && "Status: " + titleCase(status.replace(/_/g, " ")), filters.branch && "Branch: " + branchName(filters.branch), filters.staff && "Handled by: " + filters.staff, filters.from && "From " + filters.from, filters.to && "To " + filters.to].filter(Boolean).join(", ");

	// Nothing is saved here: the enquiry is marked converted only once the booking has been created. What the customer
	// asked for is carried into the new booking (the event day becomes the pickup, the enquiry becomes the booking's note).
	const convert = (e: Enquiry) => {
		if (e.status === "converted") return toast("This enquiry has already been converted to a booking");
		setOpen("");
		router.push({ pathname: "/booking/new", params: { phone: e.phone, name: e.name, enquiry: e.code, notes: "Enquiry: " + (e.subject || e.cat) + (e.notes ? " - " + e.notes : ""), event: e.event, branch: e.branch } });
	};

	return (
		<>
			<Screen
				title="Enquiries"
				right={<ExportAction path="/enquiry" name="enquiries" title="Download enquiries" query={exportQuery({ search: q.trim(), status, from_date: filters.from, to_date: filters.to, branch_id: filters.branch, handled_by: staffId, filters: exportFilters })} />}
				fab={canChange ? { label: "New enquiry", onPress: () => setForm(true) } : undefined}
				list={{
					data: rows,
					joined: true,
					keyOf: (e) => e.id,
					render: (e) => (
						<ListItem
							title={e.name}
							subtitle={`${e.code} · ${e.phone}${scope.all && branchName(e.branch) ? " · " + branchName(e.branch) : ""}`}
							lines={[
								`${titleCase(e.type)} · ${e.subject || e.cat || "-"} · ${titleCase(e.source)}`,
								`Qty ${e.qty || 1} · ${e.date ? "Needed " + dfmt(e.date) : "No date"} · by ${e.by}`,
								...(e.type === "garment" && e.status !== "converted" && availabilityOf(e, garments, allBookings, buffer) !== "-" ? [`Available: ${availabilityOf(e, garments, allBookings, buffer)}`] : []),
								...(e.type === "event" && e.event ? [`Event ${dfmt(e.event)}`] : []),
								...(e.status === "converted" ? [e.booking ? "Booking " + e.booking : "No booking linked"] : [])
							]}
							right={<Badge status={e.status} />}
							onPress={() => setOpen(e.id)}
						/>
					),
					empty: <Empty title="No enquiries found" text={filtered || q ? "No enquiries match these filters." : "Record an enquiry when a customer asks about a garment or an event."} />
				}}
			>
				<View style={{ marginBottom: 12 }}>
					<StatTiles items={[
						{ label: "Enquiries", value: rows.length, icon: "inbox", color: "primary" },
						{ label: "New", value: rows.filter((e) => e.status === "new").length, icon: "clock", color: "primary" },
						{ label: "Converted", value: rows.filter((e) => e.status === "converted").length, icon: "check", color: "primary" }
					]} />
				</View>
				<SearchFilter value={q} onChange={setQ} placeholder="ID, name or phone" onFilter={() => setFilterOpen(true)} active={!!filtered} />
			</Screen>
			<EnquiryFormSheet visible={form || !!editing} enquiry={editing} onClose={() => { setForm(false); setEditing(null); }} />
			<EnquirySheet
				id={open}
				onClose={() => setOpen("")}
				canChange={canChange}
				canConvert={canChange && can("Booking", "change")}
				onConvert={convert}
				onFollowUp={(e) => { setOpen(""); setFollowing(e); }}
				onEdit={(e) => { setOpen(""); setEditing(e); }}
				onDelete={(e) => { setOpen(""); setDeleting(e); }}
			/>
			<FollowUpSheet enquiry={following} onClose={() => setFollowing(null)} />
			<ConfirmSheet
				visible={!!deleting}
				title="Delete enquiry"
				text={"Delete the enquiry of " + (deleting?.name ?? "") + "? This cannot be undone."}
				label="Delete"
				onClose={() => setDeleting(null)}
				onConfirm={() => { if (deleting) enquiryDeleteOnServer(deleting.id); setDeleting(null); }}
			/>
			<EnquiryFilterSheet visible={filterOpen} value={filters} staffFor={staffFor} branches={scope.all ? branches.map((b) => [b.id, b.name] as [string, string]) : []} onClose={() => setFilterOpen(false)} onApply={setFilters} />
		</>
	);
}
