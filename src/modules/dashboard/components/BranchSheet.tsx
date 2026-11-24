import { Icon } from "@/common/components/ui/Icon";
import { PickRow } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setBranch } from "@/modules/settings/store/settingsSlice";

interface Props {
	visible: boolean;
	onClose: () => void;
}

export function BranchSheet({ visible, onClose }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const branches = useAppSelector((s) => s.branches.branches);
	const current = useAppSelector((s) => s.settings.branchId);
	return (
		<Sheet visible={visible} title="Switch branch" onClose={onClose}>
			{branches.map((b) => (
				<PickRow key={b.id} title={b.name} on={current === b.id} leading={<Icon name="building" size={16} color={colors.text} />} onPress={() => { dispatch(setBranch(b.id)); onClose(); toast("Switched to " + b.name); }} />
			))}
		</Sheet>
	);
}
