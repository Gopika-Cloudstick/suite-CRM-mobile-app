import { useState } from "react";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { IconTile } from "@/common/components/ui/IconTile";
import { ListItem } from "@/common/components/ui/Rows";
import { useAppSelector } from "@/store/hooks";
import { BranchFormSheet } from "../components/BranchFormSheet";

export default function BranchesPage() {
	const branches = useAppSelector((s) => s.branches.branches);
	const current = useAppSelector((s) => s.settings.branchId);
	const [form, setForm] = useState(false);

	return (
		<>
			<Screen
				title="Branches"
				fab={{ label: "Add branch", onPress: () => setForm(true) }}
				list={{
					data: branches,
					keyOf: (b) => b.id,
					render: (b) => <ListItem leading={<IconTile name="building" size={36} />} title={b.name} subtitle={`${b.code} · ${b.city} · ${b.manager}`} right={current === b.id ? <Pill label="Current" color="success" /> : undefined} onPress={() => router.push({ pathname: "/branch/[id]", params: { id: b.id } })} />
				}}
			/>
			<BranchFormSheet visible={form} onClose={() => setForm(false)} />
		</>
	);
}
