import { Button } from "@/common/components/ui/Button";
import { BankField } from "@/common/components/ui/BankField";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Row, Flex, Stack } from "@/common/components/ui/Rows";
import { PAY_MODES } from "@/common/config/appConfig";

export interface PayLine { amt: string; mode: string; bank: string; ref: string }
export const blankPayLine = (amt = ""): PayLine => ({ amt, mode: "cash", bank: "", ref: "" });

interface Props {
	lines: PayLine[];
	onChange: (lines: PayLine[]) => void;
	/** What is still unpaid after the lines entered, used to pre-fill a new line. */
	remaining: number;
	/** Problems to highlight, keyed amt0, bank0, amt1, ... by line. */
	errors?: Record<string, string | undefined>;
}

// The payment lines of a collection: each with its own amount and mode, plus the bank and reference for a non-cash mode.
export function PaymentLinesEditor({ lines, onChange, remaining, errors = {} }: Props) {
	const patch = (i: number, p: Partial<PayLine>) => onChange(lines.map((x, k) => (k === i ? { ...x, ...p } : x)));
	return (
		<>
			{lines.map((l, i) => (
				<Stack key={i}>
					<Row top>
						<Flex><TextField label="Amount" req error={errors["amt" + i]} value={l.amt} onChange={(v) => patch(i, { amt: v.replace(/[^\d.]/g, "") })} keyboard="decimal-pad" /></Flex>
						<Flex><SelectField label="Mode" value={l.mode} onChange={(v) => patch(i, { mode: v })} options={PAY_MODES} /></Flex>
					</Row>
					{l.mode !== "cash" ? (
						<Row top>
							<Flex><BankField req error={errors["bank" + i]} value={l.bank} onChange={(v) => patch(i, { bank: v })} /></Flex>
							<Flex><TextField label="Reference" value={l.ref} onChange={(v) => patch(i, { ref: v })} /></Flex>
						</Row>
					) : null}
					{lines.length > 1 ? <Button label="Remove payment" variant="ghost" size="sm" onPress={() => onChange(lines.filter((_, k) => k !== i))} /> : null}
				</Stack>
			))}
			<Button label="Add payment line" icon="plus" variant="ghost" size="sm" onPress={() => onChange([...lines, blankPayLine(remaining > 0 ? String(remaining) : "")])} />
		</>
	);
}
