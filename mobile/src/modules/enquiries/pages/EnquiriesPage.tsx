import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useInScope } from "@/common/hooks/useLookups";

import { Screen } from "@/common/components/layout/Screen";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { EnquiryFilterSheet, NO_ENQUIRY_FILTERS, enquiryFiltersActive, type EnquiryFilters } from "../components/EnquiryFilterSheet";
import { EnquiryFormSheet } from "../components/EnquiryFormSheet";
import { EnquirySheet } from "../components/EnquirySheet";
import { FollowUpSheet } from "../components/FollowUpSheet";
import { deleteEnquiry } from "../store/enquirySlice";
import type { Enquiry } from "../types/enquiry.types";

export default function EnquiriesPage() {
	const dispatch = useAppDispatch();
	const allEnquiries = useAppSelector((s) => s.enquiries.enquiries);
	const inBranch = useInScope();
	const enquiries = allEnquiries.filter((e) => inBranch(e.branch));
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [filters, setFilters] = useState<EnquiryFilters>(NO_ENQUIRY_FILTERS);
	const [filterOpen, setFilterOpen] = useState(false);
	const [form, setForm] = useState(false);
	const [editing, setEditing] = useState<Enquiry | null>(null);
	const [following, setFollowing] = useState<Enquiry | null>(null);
	const [deleting, setDeleting] = useState<Enquiry | null>(null);
	const [open, setOpen] = useState("");

	const handlers = useMemo(() => [...new Set(enquiries.map((e) => e.by).filter(Boolean))].sort(), [enquiries]);
	const rows = enquiries.filter((e) =>
		(status === "all" || e.status === status)
		&& (e.name + e.phone + e.code + e.subject).toLowerCase().includes(q.toLowerCase())
		&& (!filters.from || (e.received && e.received >= filters.from))
		&& (!filters.to || (e.received && e.received <= filters.to))
		&& (!filters.staff || e.by === filters.staff));
	const filtered = enquiryFiltersActive(filters);

	// Nothing is saved here: the enquiry is marked converted only once the booking has been created. What the customer
	// asked for is carried into the new booking (the event day becomes the pickup, the enquiry becomes the booking's note).
	const convert = (e: Enquiry) => {
		if (e.status === "converted") return toast("This enquiry has already been converted to a booking");
		setOpen("");
		router.push({ pathname: "/booking/new", params: { phone: e.phone, name: e.name, enquiry: e.code, notes: "Enquiry: " + (e.subject || e.cat) + (e.notes ? " - " + e.notes : ""), event: e.event } });
	};

	return (
		<>
			<Screen
				title="Enquiries"
				fab={{ label: "New enquiry", onPress: () => setForm(true) }}
				list={{
					data: rows,
					keyOf: (e) => e.id,
					render: (e) => (
						<ListItem
							title={e.name}
							subtitle={`${e.code} · ${e.phone}`}
							lines={[
								`${titleCase(e.type)} · ${e.subject || e.cat || "-"} · ${titleCase(e.source)}`,
								`Qty ${e.qty || 1} · ${e.date ? "Needed " + dfmt(e.date) : "No date"} · by ${e.by}`,
								...(e.type === "event" && e.event ? [`Event ${dfmt(e.event)}`] : []),
								...(e.status === "converted" ? [e.booking ? "Booking " + e.booking : "No booking linked"] : [])
							]}
							right={<Badge status={e.status} />}
							onPress={() => setOpen(e.id)}
						/>
					),
					empty: <Empty title="No enquiries found" text={filtered || q || status !== "all" ? "No enquiries match these filters." : "Record an enquiry when a customer asks about a garment or an event."} />
				}}
			>
				<View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
					<SearchBox flat value={q} onChangeText={setQ} placeholder="Name, phone, code or subject" />
					<Button icon="filter" variant={filtered ? "solid" : "ghost"} square accessibilityLabel="Filters" onPress={() => setFilterOpen(true)} />
				</View>
				<ChipRow value={status} onChange={setStatus} options={[["all", "All"], ["new", "New"], ["followed_up", "Followed up"], ["interested", "Interested"], ["converted", "Converted"], ["lost", "Lost"], ["cancelled", "Cancelled"]]} />
			</Screen>
			<EnquiryFormSheet visible={form || !!editing} enquiry={editing} onClose={() => { setForm(false); setEditing(null); }} />
			<EnquirySheet
				id={open}
				onClose={() => setOpen("")}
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
				onConfirm={() => { if (deleting) dispatch(deleteEnquiry(deleting.id)); setDeleting(null); toast("Enquiry deleted"); }}
			/>
			<EnquiryFilterSheet visible={filterOpen} value={filters} staff={handlers} onClose={() => setFilterOpen(false)} onApply={setFilters} />
		</>
	);
}
