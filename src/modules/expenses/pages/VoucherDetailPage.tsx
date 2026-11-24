import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";

export default function VoucherDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const e = useAppSelector((s) => s.expenses.expenses.find((x) => x.id === id));
	const branches = useAppSelector((s) => s.branches.branches);
	if (!e) return <Screen title="Voucher"><Empty text="Voucher not found" /></Screen>;

	return (
		<Screen title={e.voucher}>
			<Card title="Expense voucher">
				<KvList rows={[["Voucher", e.voucher], ["Date", dfmt(e.date)], ["Category", e.cat], ["Branch", branches.find((b) => b.id === e.branch)?.name ?? "-"], ["Payment mode", titleCase(e.mode)], ["Amount", money(e.amount), true], ["Remarks", e.notes || "-"]]} />
			</Card>
			<Button label="Print voucher" variant="ghost" block onPress={() => toast("Printing is not available in the demo build")} />
		</Screen>
	);
}
