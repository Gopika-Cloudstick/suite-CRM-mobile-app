import { Icon } from "@/common/components/ui/Icon";
import { PickRow } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useScope } from "@/common/hooks/useLookups";
import { setBranch } from "@/modules/settings/store/settingsSlice";

interface Props {
	visible: boolean;
	onClose: () => void;
}

export function BranchSheet({ visible, onClose }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const allBranches = useAppSelector((s) => s.branches.branches);
	const scope = useScope();
	const current = scope.branchId;
	const branches = allBranches.filter((b) => b.active !== false || b.id === current);
	// Only a super admin has this choice; a branch user is always in their own branch.
	if (!scope.canSwitch) return null;
	return (
		<Sheet visible={visible} title="Work in" onClose={onClose}>
			<PickRow title="All branches" subtitle="Every branch together" on={current === ""} leading={<Icon name="building" size={16} color={colors.text} />} onPress={() => { dispatch(setBranch("")); onClose(); toast("Showing all branches"); }} />
			{branches.map((b) => (
				<PickRow key={b.id} title={b.name} on={current === b.id} leading={<Icon name="building" size={16} color={colors.text} />} onPress={() => { dispatch(setBranch(b.id)); onClose(); toast("Switched to " + b.name); }} />
			))}
		</Sheet>
	);
}
