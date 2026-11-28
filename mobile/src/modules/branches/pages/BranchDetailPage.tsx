import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { KvList } from "@/common/components/ui/Kv";
import { ConfirmSheet } from "@/common/components/ui/ReasonSheet";
import { useCan, useScope } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBranch } from "@/modules/settings/store/settingsSlice";
import { BarcodeSettingsCard } from "../components/BarcodeSettingsCard";
import { BranchFormSheet } from "../components/BranchFormSheet";
import { BranchRecords } from "../components/BranchRecords";
import { setBranchActive } from "../store/branchSlice";
import { deleteBranch } from "../store/branchThunks";
import { isActive } from "../types/branch.types";

export default function BranchDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const can = useCan();
	const b = useAppSelector((s) => s.branches.branches.find((x) => x.id === id));
	const scope = useScope();
	const [edit, setEdit] = useState(false);
	const [del, setDel] = useState(false);
	const [err, setErr] = useState("");
	if (!b) return <Screen title="Branch"><Empty text="Branch not found" /></Screen>;
	const mayChange = can("Branch", "change");
	const active = isActive(b);

	const remove = () => {
		const why = dispatch(deleteBranch(b.id));
		if (why) return setErr(why);
		setDel(false);
		toast("Branch deleted");
		router.back();
	};

	return (
		<>
			<Screen title={b.name} right={mayChange ? <HeaderAction icon="edit" label="Edit" onPress={() => setEdit(true)} /> : undefined}>
				<Card title="Branch details">
					<KvList rows={[
						["Branch code", b.code],
						["Branch name", b.name],
						["City", b.city || "-"],
						["Contact number", b.phone || "-"],
						["Email", b.email || "-"],
						["GST ID", b.gst || "-"],
						["Status", <Badge key="s" status={active ? "active" : "closed"} label={active ? "Active" : "Inactive"} />],
						["Branch type", b.test ? "Test branch (left out of reports and totals)" : "Live branch"],
						["Security deposit", b.deposit ? b.depositPct + "% of rent" : "Not collected"],
						["Address", b.address || "-"]
					]} />
				</Card>
				<BranchRecords branchId={b.id} />
				<BarcodeSettingsCard key={b.prefix + (b.barcodeDigits ?? 4)} branch={b} />
				<View style={{ marginTop: 12, gap: 12 }}>
					{scope.canSwitch && active ? <Button label="Work in this branch" block onPress={() => { dispatch(setBranch(b.id)); toast("Now working in " + b.name); }} /> : null}
					{mayChange ? <Button label={active ? "Mark inactive" : "Mark active"} variant="ghost" block onPress={() => { if (active && b.id === scope.branchId) return toast("You are working in this branch, switch to another first"); dispatch(setBranchActive({ id: b.id, active: !active })); }} /> : null}
					{mayChange && scope.canSwitch ? <Button label="Delete branch" variant="danger" block onPress={() => { setErr(""); setDel(true); }} /> : null}
				</View>
			</Screen>
			<BranchFormSheet visible={edit} branch={b} onClose={() => setEdit(false)} />
			<ConfirmSheet visible={del} title="Delete branch" text={err || `Delete ${b.name}? Only a branch with no bookings, invoices or other records can be deleted. This cannot be undone.`} label="Delete" onClose={() => setDel(false)} onConfirm={remove} />
		</>
	);
}
