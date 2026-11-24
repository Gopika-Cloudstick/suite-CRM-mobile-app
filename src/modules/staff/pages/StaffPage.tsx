import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Pill } from "@/common/components/ui/Badge";
import { ListItem } from "@/common/components/ui/Rows";
import { useAppSelector } from "@/store/hooks";

export default function StaffPage() {
	const staff = useAppSelector((s) => s.staff.staff);
	const branches = useAppSelector((s) => s.branches.branches);
	return (
		<Screen
			title="Staff"
			list={{
				data: staff,
				keyOf: (s) => s.id,
				render: (s) => <ListItem avatar={s.name} title={s.name} subtitle={`${s.role} · ${branches.find((b) => b.id === s.branch)?.name}`} right={<Pill label={s.active ? "Active" : "Inactive"} color={s.active ? "success" : "statusRetired"} />} onPress={() => router.push({ pathname: "/staff/[id]", params: { id: s.id } })} />
			}}
		/>
	);
}
