import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Flex, Row } from "@/common/components/ui/Rows";
import { dfmt, money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { ExpenseFormSheet } from "../components/ExpenseFormSheet";
import { deleteExpense } from "../store/expenseSlice";

export default function VoucherDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const dispatch = useAppDispatch();
	const e = useAppSelector((s) => s.expenses.expenses.find((x) => x.id === id));
	const branches = useAppSelector((s) => s.branches.branches);
	const [edit, setEdit] = useState(false);
	const [del, setDel] = useState(false);
	if (!e) return <Screen title="Voucher"><Empty text="Voucher not found" /></Screen>;

	return (
		<>
			<Screen title={e.voucher}>
				<Card title="Expense voucher">
					<KvList rows={[["Voucher", e.voucher], ["Date", dfmt(e.date)], ["Category", e.cat], ["Branch", branches.find((b) => b.id === e.branch)?.name ?? "-"], ["Payment mode", titleCase(e.mode) + (e.bank ? " · " + e.bank : "")], ["Amount", money(e.amount), true], ["Remarks", e.notes || "-"]]} />
				</Card>
				<View style={{ marginTop: 12, gap: 12 }}>
					<Row>
						<Flex><Button label="Edit" icon="edit" variant="ghost" block onPress={() => setEdit(true)} /></Flex>
						<Flex><Button label="Delete" variant="danger" block onPress={() => setDel(true)} /></Flex>
					</Row>
					<Button label="Print voucher" variant="ghost" block onPress={() => toast("Printing is not available in the demo build")} />
				</View>
			</Screen>
			<ExpenseFormSheet visible={edit} expense={e} onClose={() => setEdit(false)} />
			<ReasonSheet
				visible={del}
				title="Delete expense"
				text={`Delete ${e.voucher} (${money(e.amount)})? The expense and its voucher are removed and no longer count in the totals.`}
				label="Delete expense"
				onClose={() => setDel(false)}
				onConfirm={() => { dispatch(deleteExpense(e.id)); setDel(false); router.back(); toast("Expense deleted"); }}
			/>
		</>
	);
}
