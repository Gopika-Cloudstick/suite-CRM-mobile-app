import { useState } from "react";
import { router } from "expo-router";
import { useInScope } from "@/common/hooks/useLookups";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { Empty } from "@/common/components/ui/Empty";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useAppSelector } from "@/store/hooks";
import { CredentialsSheet, type Credentials } from "../components/CredentialsSheet";
import { StaffFormSheet } from "../components/StaffFormSheet";

export default function StaffPage() {
	const allStaff = useAppSelector((s) => s.staff.staff);
	const inBranch = useInScope();
	const staff = allStaff.filter((s) => inBranch(s.branch));
	const branches = useAppSelector((s) => s.branches.branches);
	const [q, setQ] = useState("");
	const [form, setForm] = useState(false);
	const [creds, setCreds] = useState<Credentials | null>(null);
	const rows = staff.filter((s) => (s.name + s.email + s.phone + s.code).toLowerCase().includes(q.toLowerCase()));
	return (
		<>
			<Screen
				title="Staff"
				fab={{ label: "Add staff", onPress: () => setForm(true) }}
				list={{
					data: rows,
					keyOf: (s) => s.id,
					empty: <Empty text="No staff found" />,
					render: (s) => <ListItem avatar={s.name} title={s.name} subtitle={`${s.role} · ${branches.find((b) => b.id === s.branch)?.name ?? "All branches"}`} right={<Pill label={s.active ? "Active" : "Inactive"} color={s.active ? "success" : "statusRetired"} />} onPress={() => router.push({ pathname: "/staff/[id]", params: { id: s.id } })} />
				}}
			>
				<SearchBox value={q} onChangeText={setQ} placeholder="Name, staff ID, email or phone" />
			</Screen>
			<StaffFormSheet visible={form} onClose={() => setForm(false)} onCreated={setCreds} />
			<CredentialsSheet credentials={creds} onClose={() => setCreds(null)} />
		</>
	);
}
