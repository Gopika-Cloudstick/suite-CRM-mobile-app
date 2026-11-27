import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Button } from "@/common/components/ui/Button";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBranch } from "@/modules/settings/store/settingsSlice";
import { BranchFormSheet } from "../components/BranchFormSheet";

export default function BranchDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const b = useAppSelector((s) => s.branches.branches.find((x) => x.id === id));
	const [edit, setEdit] = useState(false);
	if (!b) return <Screen title="Branch"><Empty text="Branch not found" /></Screen>;

	return (
		<>
			<Screen title={b.name} right={<HeaderAction icon="edit" label="Edit" onPress={() => setEdit(true)} />}>
				<Card title="Branch">
					<KvList rows={[["Branch name", b.name], ["Branch code", b.code], ["City", b.city], ["Contact number", b.phone], ["Email", b.email], ["Tax / GST ID", b.gst], ["Security deposit", b.deposit ? b.depositPct + "% of rent" : "Off"], ["Barcode prefix", b.prefix], ["Address", b.address]]} />
				</Card>
				<View style={{ marginTop: 12 }}><Button label="Switch to this branch" block onPress={() => { dispatch(setBranch(b.id)); toast("Switched to " + b.name); }} /></View>
			</Screen>
			<BranchFormSheet visible={edit} branch={b} onClose={() => setEdit(false)} />
		</>
	);
}
