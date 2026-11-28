import { useState } from "react";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { IconTile } from "@/common/components/ui/IconTile";
import { ListItem } from "@/common/components/ui/Rows";
import { useScope } from "@/common/hooks/useLookups";
import { useAppSelector } from "@/store/hooks";
import { BranchFormSheet } from "../components/BranchFormSheet";

export default function BranchesPage() {
	const all = useAppSelector((s) => s.branches.branches);
	const scope = useScope();
	// A branch user sees only their own branch; a super admin sees them all.
	const branches = all.filter((b) => scope.isBound ? b.id === scope.branchId : true);
	const current = scope.branchId;
	const [form, setForm] = useState(false);

	return (
		<>
			<Screen
				title="Branches"
				fab={scope.canSwitch ? { label: "Add branch", onPress: () => setForm(true) } : undefined}
				list={{
					data: branches,
					keyOf: (b) => b.id,
					render: (b) => <ListItem leading={<IconTile name="building" size={36} />} title={b.name} subtitle={`${b.code} · ${b.city}`} right={current === b.id ? <Pill label="Current" color="success" /> : undefined} onPress={() => router.push({ pathname: "/branch/[id]", params: { id: b.id } })} />
				}}
			/>
			<BranchFormSheet visible={form} onClose={() => setForm(false)} />
		</>
	);
}
