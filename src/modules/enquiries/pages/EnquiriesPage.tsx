import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Badge } from "@/common/components/ui/Badge";
import { ChipRow } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { dfmt, titleCase } from "@/common/utils/format";
import { useAppSelector } from "@/store/hooks";
import { EnquiryFormSheet } from "../components/EnquiryFormSheet";
import { EnquirySheet } from "../components/EnquirySheet";

export default function EnquiriesPage() {
	const enquiries = useAppSelector((s) => s.enquiries.enquiries);
	const [status, setStatus] = useState("all");
	const [q, setQ] = useState("");
	const [form, setForm] = useState(false);
	const [open, setOpen] = useState("");

	const rows = enquiries.filter((e) => (status === "all" || e.status === status) && (e.name + e.phone + e.code + e.subject).toLowerCase().includes(q.toLowerCase()));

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
							lines={[`${titleCase(e.type)} · ${e.subject} · ${titleCase(e.source)}`, `${e.type === "event" && e.event ? "Event " + dfmt(e.event) + " · " : ""}Needed ${dfmt(e.date)} · by ${e.by}`]}
							right={<Badge status={e.status} />}
							onPress={() => setOpen(e.id)}
						/>
					),
					empty: <Empty text="No enquiries found" />
				}}
			>
				<SearchBox value={q} onChangeText={setQ} placeholder="Name, phone, code or subject" />
				<View style={{ marginBottom: 12 }}>
					<ChipRow value={status} onChange={setStatus} options={[["all", "All"], ["new", "New"], ["followed_up", "Followed up"], ["interested", "Interested"], ["converted", "Converted"], ["lost", "Lost"], ["cancelled", "Cancelled"]]} />
				</View>
			</Screen>
			<EnquiryFormSheet visible={form} onClose={() => setForm(false)} />
			<EnquirySheet id={open} onClose={() => setOpen("")} onConvert={(e) => { setOpen(""); router.push({ pathname: "/booking/new", params: { phone: e.phone, name: e.name, enquiry: e.code } }); }} />
		</>
	);
}

